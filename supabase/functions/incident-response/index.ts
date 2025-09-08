import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface IncidentData {
  title: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  category: 'security_breach' | 'data_leak' | 'unauthorized_access' | 'system_compromise' | 'policy_violation'
  description: string
  affected_systems: string[]
  affected_users: string[]
  indicators: Indicator[]
  remediation_steps: string[]
}

interface Indicator {
  risk_score: number;
  event_type: string;
}

interface IncidentDetails extends IncidentData {
  classification: {
    category: string;
    severity: string;
    confidence: number;
  };
  response_plan: string[];
  auto_assigned: boolean;
}

interface IncidentResponse {
  id: string
  title: string
  severity: string
  status: 'open' | 'investigating' | 'contained' | 'resolved' | 'closed'
  assigned_to: string | null
  created_at: string
  updated_at: string
  incident_details: IncidentDetails
  timeline: IncidentTimelineEntry[]
}

interface IncidentTimelineEntry {
  timestamp: string
  action: string
  details: string
  performed_by: string
  status_change?: string
}

// Incident response playbooks
const responsePlaybooks = {
  security_breach: {
    immediate_steps: [
      'Isolate affected systems',
      'Preserve evidence',
      'Notify security team',
      'Assess scope of breach'
    ],
    investigation_steps: [
      'Collect system logs',
      'Interview affected users',
      'Analyze attack vectors',
      'Identify root cause'
    ],
    containment_steps: [
      'Block malicious IPs',
      'Revoke compromised credentials',
      'Patch vulnerabilities',
      'Monitor for lateral movement'
    ],
    recovery_steps: [
      'Restore from clean backups',
      'Implement additional controls',
      'User training and awareness',
      'Update security policies'
    ]
  },
  unauthorized_access: {
    immediate_steps: [
      'Disable compromised accounts',
      'Change all related passwords',
      'Review access logs',
      'Enable additional monitoring'
    ],
    investigation_steps: [
      'Trace access patterns',
      'Check for privilege escalation',
      'Review user permissions',
      'Identify entry method'
    ],
    containment_steps: [
      'Implement MFA enforcement',
      'Review and update permissions',
      'Block suspicious activities',
      'Monitor account activities'
    ],
    recovery_steps: [
      'Restore legitimate access',
      'Implement least privilege',
      'Security awareness training',
      'Update access policies'
    ]
  }
}

// Automatic incident classification
function classifyIncident(indicators: Indicator[]): { category: string, severity: string, confidence: number } {
  let category = 'policy_violation'
  let severity = 'low'
  let confidence = 0.5

  // Analyze indicators
  const highRiskIndicators = indicators.filter(i => i.risk_score >= 80).length
  const mediumRiskIndicators = indicators.filter(i => i.risk_score >= 50 && i.risk_score < 80).length

  if (highRiskIndicators > 0) {
    severity = 'critical'
    confidence = 0.9
    
    if (indicators.some(i => i.event_type.includes('breach') || i.event_type.includes('compromise'))) {
      category = 'security_breach'
    } else if (indicators.some(i => i.event_type.includes('unauthorized') || i.event_type.includes('access'))) {
      category = 'unauthorized_access'
    }
  } else if (mediumRiskIndicators > 2) {
    severity = 'high'
    confidence = 0.8
    category = 'unauthorized_access'
  } else if (mediumRiskIndicators > 0) {
    severity = 'medium'
    confidence = 0.7
  }

  return { category, severity, confidence }
}

// Generate incident response plan
function generateResponsePlan(category: string, severity: string): string[] {
  const playbook = responsePlaybooks[category as keyof typeof responsePlaybooks]
  
  if (!playbook) {
    return [
      'Assess the situation',
      'Document all findings',
      'Consult security team',
      'Follow standard procedures'
    ]
  }

  let steps = [...playbook.immediate_steps]
  
  if (severity === 'high' || severity === 'critical') {
    steps = [...steps, ...playbook.investigation_steps, ...playbook.containment_steps]
  }
  
  if (severity === 'critical') {
    steps = [...steps, ...playbook.recovery_steps]
  }

  return steps
}

// Auto-assign incident based on severity and category
function autoAssignIncident(severity: string, category: string): string | null {
  // In a real implementation, this would query for available responders
  if (severity === 'critical') {
    return 'security-team-lead'
  } else if (severity === 'high') {
    return 'security-analyst'
  } else if (category === 'security_breach') {
    return 'incident-responder'
  }
  
  return null
}

// Send notifications based on severity
async function sendNotifications(incident: IncidentResponse, supabaseClient: SupabaseClient) {
  const notifications = []

  if (incident.severity === 'critical') {
    notifications.push({
      type: 'email',
      recipients: ['security-team@company.com', 'ciso@company.com'],
      subject: `CRITICAL SECURITY INCIDENT: ${incident.title}`,
      urgency: 'immediate'
    })
    
    notifications.push({
      type: 'sms',
      recipients: ['security-team-lead'],
      message: `Critical security incident detected: ${incident.title}`,
      urgency: 'immediate'
    })
  } else if (incident.severity === 'high') {
    notifications.push({
      type: 'email',
      recipients: ['security-team@company.com'],
      subject: `High Priority Security Incident: ${incident.title}`,
      urgency: 'high'
    })
  }

  // Log notifications (in real implementation, actually send them)
  for (const notification of notifications) {
    console.log('Notification queued:', notification)
    
    await supabaseClient.rpc('log_security_event', {
      _user_id: null,
      _event_type: 'incident_notification_sent',
      _event_details: {
        incident_id: incident.id,
        notification_type: notification.type,
        urgency: notification.urgency
      },
      _risk_score: 0
    })
  }

  return notifications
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

    const { action, ...data } = await req.json()

    switch (action) {
      case 'create_incident': {
        const { incident_data, user_id } = data
        
        // Auto-classify if indicators are provided
        let classification = { category: incident_data.category, severity: incident_data.severity, confidence: 1.0 }
        if (incident_data.indicators && incident_data.indicators.length > 0) {
          classification = classifyIncident(incident_data.indicators)
        }

        // Generate response plan
        const responsePlan = generateResponsePlan(classification.category, classification.severity)
        
        // Auto-assign if possible
        const assignedTo = autoAssignIncident(classification.severity, classification.category)

        // Create incident record
        const incident: Partial<IncidentResponse> = {
          title: incident_data.title,
          severity: classification.severity,
          status: 'open',
          assigned_to: assignedTo,
          incident_details: {
            ...incident_data,
            classification,
            response_plan: responsePlan,
            auto_assigned: !!assignedTo
          }
        }

        const { data: createdIncident, error } = await supabaseClient
          .from('security_incidents')
          .insert(incident)
          .select()
          .single()

        if (error) throw error

        // Create initial timeline entry
        await supabaseClient
          .from('incident_timeline')
          .insert({
            incident_id: createdIncident.id,
            action: 'incident_created',
            details: `Incident created with ${classification.severity} severity`,
            performed_by: user_id || 'system',
            status_change: 'open'
          })

        // Send notifications
        const notifications = await sendNotifications(createdIncident, supabaseClient)

        // Log security event
        await supabaseClient.rpc('log_security_event', {
          _user_id: user_id,
          _event_type: 'security_incident_created',
          _event_details: {
            incident_id: createdIncident.id,
            severity: classification.severity,
            category: classification.category
          },
          _risk_score: classification.severity === 'critical' ? 90 : 
                       classification.severity === 'high' ? 70 : 30
        })

        return new Response(
          JSON.stringify({
            success: true,
            incident: createdIncident,
            classification,
            response_plan: responsePlan,
            notifications_sent: notifications.length
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      case 'update_incident': {
        const { incident_id, updates, user_id } = data

        const { data: updatedIncident, error } = await supabaseClient
          .from('security_incidents')
          .update({
            ...updates,
            updated_at: new Date().toISOString()
          })
          .eq('id', incident_id)
          .select()
          .single()

        if (error) throw error

        // Add timeline entry for update
        await supabaseClient
          .from('incident_timeline')
          .insert({
            incident_id,
            action: 'incident_updated',
            details: `Incident updated: ${Object.keys(updates).join(', ')}`,
            performed_by: user_id || 'system',
            status_change: updates.status
          })

        return new Response(
          JSON.stringify({
            success: true,
            incident: updatedIncident
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      case 'get_incidents': {
        const { status, severity, limit = 50 } = data

        let query = supabaseClient
          .from('security_incidents')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(limit)

        if (status) query = query.eq('status', status)
        if (severity) query = query.eq('severity', severity)

        const { data: incidents, error } = await query

        if (error) throw error

        return new Response(
          JSON.stringify({
            success: true,
            incidents
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      case 'get_incident_timeline': {
        const { incident_id } = data

        const { data: timeline, error } = await supabaseClient
          .from('incident_timeline')
          .select('*')
          .eq('incident_id', incident_id)
          .order('timestamp', { ascending: true })

        if (error) throw error

        return new Response(
          JSON.stringify({
            success: true,
            timeline
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      default:
        return new Response(
          JSON.stringify({ error: 'Invalid action' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
    }

  } catch (error) {
    console.error('Incident response error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})