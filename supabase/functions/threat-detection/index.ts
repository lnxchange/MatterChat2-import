import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SecurityEvent {
  user_id: string | null
  event_type: string
  event_details: Record<string, unknown>
  ip_address: string | null
  user_agent: string | null
  session_id: string | null
  risk_score: number
  timestamp: string
}

interface ThreatPattern {
  type: 'brute_force' | 'credential_stuffing' | 'suspicious_location' | 'account_takeover' | 'bot_activity'
  threshold: number
  timeWindow: number // minutes
  riskScore: number
}

const threatPatterns: ThreatPattern[] = [
  { type: 'brute_force', threshold: 5, timeWindow: 15, riskScore: 80 },
  { type: 'credential_stuffing', threshold: 10, timeWindow: 60, riskScore: 70 },
  { type: 'suspicious_location', threshold: 1, timeWindow: 1440, riskScore: 50 },
  { type: 'account_takeover', threshold: 3, timeWindow: 30, riskScore: 90 },
  { type: 'bot_activity', threshold: 20, timeWindow: 5, riskScore: 60 }
]

// Analyze user behavior patterns
function analyzeUserBehavior(events: SecurityEvent[]): number {
  let totalRisk = 0
  const now = new Date()

  // Check for failed login attempts
  const failedLogins = events.filter(e => 
    e.event_type === 'login_failed' &&
    new Date(e.timestamp) > new Date(now.getTime() - 15 * 60 * 1000)
  ).length
  
  if (failedLogins >= 5) totalRisk += 40

  // Check for multiple IP addresses
  const uniqueIPs = new Set(events.map(e => e.ip_address).filter(Boolean))
  if (uniqueIPs.size > 3) totalRisk += 20

  // Check for rapid requests
  const recentEvents = events.filter(e => 
    new Date(e.timestamp) > new Date(now.getTime() - 5 * 60 * 1000)
  ).length
  
  if (recentEvents > 20) totalRisk += 30

  // Check for unusual time patterns
  const currentHour = now.getHours()
  const nightTimeEvents = events.filter(e => {
    const hour = new Date(e.timestamp).getHours()
    return hour < 6 || hour > 22
  }).length
  
  if (nightTimeEvents > 0 && currentHour > 6 && currentHour < 22) totalRisk += 15

  return Math.min(totalRisk, 100)
}

// Detect geographic anomalies
function detectGeographicAnomalies(events: SecurityEvent[]): number {
  const ipLocations = events
    .filter(e => e.ip_address && e.event_details?.location)
    .map(e => e.event_details.location)

  if (ipLocations.length < 2) return 0

  // Simple distance check (in real implementation, use proper geolocation)
  const uniqueCountries = new Set(ipLocations.map((loc: unknown) => (loc as { country: string }).country))
  
  if (uniqueCountries.size > 2) return 40
  if (uniqueCountries.size > 1) return 20
  
  return 0
}

// Check for known malicious patterns
function checkMaliciousPatterns(event: SecurityEvent): number {
  let risk = 0

  // Check user agent for bot patterns
  if (event.user_agent) {
    const botPatterns = ['bot', 'crawler', 'spider', 'scraper', 'python', 'curl']
    if (botPatterns.some(pattern => event.user_agent!.toLowerCase().includes(pattern))) {
      risk += 30
    }
  }

  // Check for SQL injection attempts
  if (event.event_details && typeof event.event_details === 'object') {
    const details = JSON.stringify(event.event_details).toLowerCase()
    const sqlPatterns = ['union select', 'drop table', 'insert into', '1=1', 'or 1=1']
    if (sqlPatterns.some(pattern => details.includes(pattern))) {
      risk += 60
    }
  }

  // Check for XSS attempts
  if (event.event_details) {
    const xssPatterns = ['<script', 'javascript:', 'onerror=', 'onload=']
    const details = JSON.stringify(event.event_details).toLowerCase()
    if (xssPatterns.some(pattern => details.includes(pattern))) {
      risk += 50
    }
  }

  return Math.min(risk, 100)
}

// Generate security alert
async function generateSecurityAlert(
  supabaseClient: SupabaseClient,
  threat: ThreatPattern,
  events: SecurityEvent[],
  riskScore: number
) {
  const alertData = {
    alert_type: threat.type,
    severity: riskScore >= 80 ? 'critical' : riskScore >= 60 ? 'high' : 'medium',
    risk_score: riskScore,
    event_count: events.length,
    time_window: threat.timeWindow,
    affected_users: [...new Set(events.map(e => e.user_id).filter(Boolean))],
    affected_ips: [...new Set(events.map(e => e.ip_address).filter(Boolean))],
    first_event: events[0]?.timestamp,
    last_event: events[events.length - 1]?.timestamp,
    details: {
      threat_pattern: threat,
      sample_events: events.slice(0, 5)
    }
  }

  // Store alert in database
  const { error } = await supabaseClient
    .from('security_alerts')
    .insert({
      alert_type: alertData.alert_type,
      severity: alertData.severity,
      risk_score: alertData.risk_score,
      alert_details: alertData,
      status: 'active',
      created_at: new Date().toISOString()
    })

  if (error) {
    console.error('Failed to store security alert:', error)
  }

  return alertData
}

Deno.serve(async (req) => {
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

    const { events, realtime = false } = await req.json()

    if (!events || !Array.isArray(events)) {
      return new Response(
        JSON.stringify({ error: 'Invalid events data' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const results = []
    const alerts = []

    // Analyze each event
    for (const event of events) {
      let totalRisk = event.risk_score || 0

      // Add behavioral analysis
      const behaviorRisk = analyzeUserBehavior(events.filter(e => e.user_id === event.user_id))
      totalRisk += behaviorRisk

      // Add geographic analysis
      const geoRisk = detectGeographicAnomalies(events.filter(e => e.user_id === event.user_id))
      totalRisk += geoRisk

      // Add malicious pattern detection
      const patternRisk = checkMaliciousPatterns(event)
      totalRisk += patternRisk

      // Check against threat patterns
      for (const pattern of threatPatterns) {
        const timeWindowEvents = events.filter(e => {
          const eventTime = new Date(e.timestamp)
          const windowStart = new Date(Date.now() - pattern.timeWindow * 60 * 1000)
          return eventTime >= windowStart && 
                 (pattern.type === 'brute_force' && e.event_type === 'login_failed') ||
                 (pattern.type === 'bot_activity' && e.user_agent?.includes('bot')) ||
                 (pattern.type === 'suspicious_location' && geoRisk > 0)
        })

        if (timeWindowEvents.length >= pattern.threshold) {
          totalRisk = Math.max(totalRisk, pattern.riskScore)
          
          // Generate alert
          const alert = await generateSecurityAlert(
            supabaseClient,
            pattern,
            timeWindowEvents,
            totalRisk
          )
          alerts.push(alert)
        }
      }

      results.push({
        ...event,
        computed_risk_score: Math.min(totalRisk, 100),
        risk_factors: {
          behavior_risk: behaviorRisk,
          geographic_risk: geoRisk,
          pattern_risk: patternRisk
        }
      })
    }

    // If real-time monitoring, also check for immediate threats
    if (realtime) {
      const recentAlerts = alerts.filter(alert => alert.severity === 'critical')
      
      if (recentAlerts.length > 0) {
        // In a real implementation, this would trigger webhooks, emails, etc.
        console.log('CRITICAL SECURITY ALERT:', recentAlerts)
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        analyzed_events: results.length,
        alerts_generated: alerts.length,
        max_risk_score: Math.max(...results.map(r => r.computed_risk_score)),
        alerts: alerts,
        results: results
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Threat detection error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})