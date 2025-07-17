import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RateLimitConfig {
  endpoint: string
  maxRequests: number
  windowDuration: string // e.g., '1 hour', '1 minute'
}

const defaultRateLimits: RateLimitConfig[] = [
  { endpoint: '/auth/signin', maxRequests: 5, windowDuration: '15 minutes' },
  { endpoint: '/auth/signup', maxRequests: 3, windowDuration: '1 hour' },
  { endpoint: '/api/jobs', maxRequests: 100, windowDuration: '1 hour' },
  { endpoint: '/api/messages', maxRequests: 50, windowDuration: '1 hour' },
  { endpoint: '/mfa/verify', maxRequests: 10, windowDuration: '15 minutes' },
]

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

    const { identifier, endpoint } = await req.json()
    
    if (!identifier || !endpoint) {
      return new Response(
        JSON.stringify({ error: 'Missing identifier or endpoint' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Find rate limit config for this endpoint
    const config = defaultRateLimits.find(limit => 
      endpoint.includes(limit.endpoint)
    ) || { endpoint: 'default', maxRequests: 100, windowDuration: '1 hour' }

    const now = new Date()
    const windowStart = new Date(now.getTime() - (60 * 60 * 1000)) // 1 hour ago

    // Check current rate limit
    const { data: existingLimit, error: fetchError } = await supabaseClient
      .from('rate_limits')
      .select('*')
      .eq('identifier', identifier)
      .eq('endpoint', endpoint)
      .gte('window_start', windowStart.toISOString())
      .single()

    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('Rate limit fetch error:', fetchError)
      return new Response(
        JSON.stringify({ error: 'Rate limit check failed' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    if (existingLimit) {
      // Update existing rate limit
      if (existingLimit.request_count >= config.maxRequests) {
        // Rate limit exceeded
        await supabaseClient.rpc('log_security_event', {
          _user_id: null,
          _event_type: 'rate_limit_exceeded',
          _event_details: {
            identifier,
            endpoint,
            requests: existingLimit.request_count,
            max_requests: config.maxRequests
          },
          _risk_score: 30
        })

        return new Response(
          JSON.stringify({ 
            error: 'Rate limit exceeded',
            resetTime: new Date(existingLimit.window_start).getTime() + (60 * 60 * 1000)
          }),
          {
            status: 429,
            headers: { 
              ...corsHeaders, 
              'Content-Type': 'application/json',
              'Retry-After': '3600'
            }
          }
        )
      }

      // Increment request count
      const { error: updateError } = await supabaseClient
        .from('rate_limits')
        .update({ 
          request_count: existingLimit.request_count + 1,
          updated_at: now.toISOString()
        })
        .eq('id', existingLimit.id)

      if (updateError) {
        console.error('Rate limit update error:', updateError)
      }
    } else {
      // Create new rate limit entry
      const { error: insertError } = await supabaseClient
        .from('rate_limits')
        .insert({
          identifier,
          endpoint,
          request_count: 1,
          window_start: now.toISOString(),
          window_duration: config.windowDuration,
          max_requests: config.maxRequests
        })

      if (insertError) {
        console.error('Rate limit insert error:', insertError)
      }
    }

    // Clean up old rate limit records
    await supabaseClient.rpc('cleanup_rate_limits')

    return new Response(
      JSON.stringify({ 
        success: true,
        remaining: config.maxRequests - (existingLimit?.request_count || 0) - 1
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Rate limiter error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})