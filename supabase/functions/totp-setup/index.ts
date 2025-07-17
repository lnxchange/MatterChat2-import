import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3'
import { crypto } from 'https://deno.land/std@0.208.0/crypto/mod.ts'
import { encodeBase32 } from 'https://deno.land/std@0.208.0/encoding/base32.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Generate a cryptographically secure random secret
function generateTOTPSecret(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return encodeBase32(bytes).replace(/=/g, '')
}

// Generate TOTP URI for QR code
function generateTOTPUri(secret: string, email: string, issuer: string = 'LexNova'): string {
  const encodedEmail = encodeURIComponent(email)
  const encodedIssuer = encodeURIComponent(issuer)
  return `otpauth://totp/${encodedIssuer}:${encodedEmail}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`
}

// Verify TOTP code
async function verifyTOTP(secret: string, token: string): Promise<boolean> {
  const window = 1 // Allow 1 time step tolerance (30 seconds before/after)
  const timeStep = Math.floor(Date.now() / 1000 / 30)
  
  for (let i = -window; i <= window; i++) {
    const testTimeStep = timeStep + i
    if (await generateTOTPToken(secret, testTimeStep) === token) {
      return true
    }
  }
  
  return false
}

// Generate TOTP token for a specific time step
async function generateTOTPToken(secret: string, timeStep: number): Promise<string> {
  // Decode base32 secret
  const decodedSecret = new Uint8Array(secret.length * 5 / 8)
  let bits = 0
  let value = 0
  let index = 0
  
  for (const char of secret.toUpperCase()) {
    const val = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(char)
    if (val === -1) continue
    
    value = (value << 5) | val
    bits += 5
    
    if (bits >= 8) {
      decodedSecret[index++] = (value >>> (bits - 8)) & 255
      bits -= 8
    }
  }
  
  // Convert time step to 8-byte big-endian
  const timeBytes = new ArrayBuffer(8)
  const timeView = new DataView(timeBytes)
  timeView.setUint32(4, timeStep, false) // big-endian
  
  // HMAC-SHA1
  const key = await crypto.subtle.importKey(
    'raw',
    decodedSecret,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  )
  
  const hmac = await crypto.subtle.sign('HMAC', key, timeBytes)
  const hmacArray = new Uint8Array(hmac)
  
  // Dynamic truncation
  const offset = hmacArray[hmacArray.length - 1] & 0xf
  const code = (
    ((hmacArray[offset] & 0x7f) << 24) |
    ((hmacArray[offset + 1] & 0xff) << 16) |
    ((hmacArray[offset + 2] & 0xff) << 8) |
    (hmacArray[offset + 3] & 0xff)
  ) % 1000000
  
  return code.toString().padStart(6, '0')
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Get user from authorization header
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    )

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const { action, token } = await req.json()

    if (action === 'setup') {
      // Check if user already has MFA set up
      const { data: existingMFA } = await supabaseClient
        .from('user_mfa')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (existingMFA && existingMFA.is_verified) {
        return new Response(
          JSON.stringify({ error: 'MFA already set up' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Generate new secret
      const secret = generateTOTPSecret()
      const uri = generateTOTPUri(secret, user.email!)

      // Save or update MFA record
      const { error: upsertError } = await supabaseClient
        .from('user_mfa')
        .upsert({
          user_id: user.id,
          secret_key: secret,
          is_verified: false
        })

      if (upsertError) {
        console.error('MFA setup error:', upsertError)
        return new Response(
          JSON.stringify({ error: 'Failed to set up MFA' }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Log security event
      await supabaseClient.rpc('log_security_event', {
        _user_id: user.id,
        _event_type: 'mfa_setup_initiated',
        _event_details: { email: user.email },
        _risk_score: 0
      })

      return new Response(
        JSON.stringify({ 
          secret,
          uri,
          qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(uri)}`
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )

    } else if (action === 'verify') {
      if (!token) {
        return new Response(
          JSON.stringify({ error: 'Missing token' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Get user's MFA record
      const { data: mfaRecord, error: mfaError } = await supabaseClient
        .from('user_mfa')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (mfaError || !mfaRecord) {
        return new Response(
          JSON.stringify({ error: 'MFA not set up' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Verify the token
      const isValid = await verifyTOTP(mfaRecord.secret_key, token)

      if (!isValid) {
        // Log failed verification
        await supabaseClient.rpc('log_security_event', {
          _user_id: user.id,
          _event_type: 'mfa_verification_failed',
          _event_details: { email: user.email },
          _risk_score: 50
        })

        return new Response(
          JSON.stringify({ error: 'Invalid token' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Update MFA record as verified
      const { error: updateError } = await supabaseClient
        .from('user_mfa')
        .update({
          is_verified: true,
          verified_at: new Date().toISOString(),
          last_used_at: new Date().toISOString()
        })
        .eq('user_id', user.id)

      if (updateError) {
        console.error('MFA verification update error:', updateError)
        return new Response(
          JSON.stringify({ error: 'Failed to verify MFA' }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Log successful verification
      await supabaseClient.rpc('log_security_event', {
        _user_id: user.id,
        _event_type: 'mfa_verified',
        _event_details: { email: user.email },
        _risk_score: -10
      })

      return new Response(
        JSON.stringify({ success: true }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )

    } else if (action === 'authenticate') {
      if (!token) {
        return new Response(
          JSON.stringify({ error: 'Missing token' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Get user's verified MFA record
      const { data: mfaRecord, error: mfaError } = await supabaseClient
        .from('user_mfa')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_verified', true)
        .single()

      if (mfaError || !mfaRecord) {
        return new Response(
          JSON.stringify({ error: 'MFA not enabled' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Verify the token
      const isValid = await verifyTOTP(mfaRecord.secret_key, token)

      if (!isValid) {
        // Log failed authentication
        await supabaseClient.rpc('log_security_event', {
          _user_id: user.id,
          _event_type: 'mfa_authentication_failed',
          _event_details: { email: user.email },
          _risk_score: 40
        })

        return new Response(
          JSON.stringify({ error: 'Invalid token' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Update last used timestamp
      await supabaseClient
        .from('user_mfa')
        .update({ last_used_at: new Date().toISOString() })
        .eq('user_id', user.id)

      // Log successful authentication
      await supabaseClient.rpc('log_security_event', {
        _user_id: user.id,
        _event_type: 'mfa_authenticated',
        _event_details: { email: user.email },
        _risk_score: -10
      })

      return new Response(
        JSON.stringify({ success: true }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('TOTP setup error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})