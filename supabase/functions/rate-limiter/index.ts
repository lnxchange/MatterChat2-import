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

function parseWindowMs(duration: string): number {
  const [rawValue, rawUnit] = duration.split(/\s+/)
  const value = parseInt(rawValue, 10)
  const unit = (rawUnit || 'hour').toLowerCase()
  if (!Number.isFinite(value)) return 60 * 60 * 1000
  if (unit.startsWith('sec')) return value * 1000
  if (unit.startsWith('min')) return value * 60 * 1000
  if (unit.startsWith('hour')) return value * 60 * 60 * 1000
  if (unit.startsWith('day')) return value * 24 * 60 * 60 * 1000
  return 60 * 60 * 1000
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseService = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: { autoRefreshToken: false, persistSession: false }
      }
    )

    const authHeader = req.headers.get('Authorization') || ''
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing or invalid Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabaseService.auth.getUser(token)
    if (authError || !user) {
      console.error('Auth error:', authError)
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const body = await req.json().catch(() => ({})) as { endpoint?: string }
    const endpoint = body.endpoint
    if (!endpoint) {
      return new Response(JSON.stringify({ error: 'Missing endpoint' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Find rate limit config for this endpoint
    const config = defaultRateLimits.find(limit => endpoint.includes(limit.endpoint))
      || { endpoint: 'default', maxRequests: 100, windowDuration: '1 hour' }

    const identifier = user.id
    const now = new Date()
    const windowMs = parseWindowMs(config.windowDuration)
    const windowStart = new Date(now.getTime() - windowMs)

    // Check current rate limit (use normalized endpoint key)
    const { data: existingLimit, error: fetchError } = await supabaseService
      .from('rate_limits')
      .select('*')
      .eq('identifier', identifier)
      .eq('endpoint', config.endpoint)
      .gte('window_start', windowStart.toISOString())
      .order('window_start', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (fetchError) {
      console.error('Rate limit fetch error:', fetchError)
      return new Response(JSON.stringify({ error: 'Rate limit check failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    if (existingLimit) {
      if (existingLimit.request_count >= config.maxRequests) {
        const resetTime = new Date(existingLimit.window_start).getTime() + windowMs

        await supabaseService.rpc('log_security_event', {
          _user_id: user.id,
          _event_type: 'rate_limit_exceeded',
          _event_details: {
            identifier,
            endpoint: config.endpoint,
            requests: existingLimit.request_count,
            max_requests: config.maxRequests
          },
          _risk_score: 30
        })

        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded', resetTime }),
          {
            status: 429,
            headers: {
              ...corsHeaders,
              'Content-Type': 'application/json',
              'Retry-After': Math.max(0, Math.ceil((resetTime - now.getTime()) / 1000)).toString()
            }
          }
        )
      }

      const { error: updateError } = await supabaseService
        .from('rate_limits')
        .update({ request_count: existingLimit.request_count + 1, updated_at: now.toISOString() })
        .eq('id', existingLimit.id)

      if (updateError) {
        console.error('Rate limit update error:', updateError)
      }
    } else {
      const { error: insertError } = await supabaseService
        .from('rate_limits')
        .insert({
          identifier,
          endpoint: config.endpoint,
          request_count: 1,
          window_start: now.toISOString(),
          window_duration: config.windowDuration,
          max_requests: config.maxRequests
        })

      if (insertError) {
        console.error('Rate limit insert error:', insertError)
      }
    }

    // Housekeeping
    await supabaseService.rpc('cleanup_rate_limits')

    const remaining = (() => {
      const used = (existingLimit?.request_count ?? 0) + 1
      return Math.max(0, config.maxRequests - used)
    })()

    return new Response(JSON.stringify({ success: true, remaining }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  } catch (error) {
    console.error('Rate limiter error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})