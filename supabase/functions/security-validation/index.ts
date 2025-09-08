import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type SecurityValidationRequest =
  | { type: 'role_assignment'; data: { role: string }; context?: { ip_address?: string; user_agent?: string; session_id?: string; } }
  | { type: 'sensitive_operation'; data: Record<string, never>; context?: { ip_address?: string; user_agent?: string; session_id?: string; } }
  | { type: 'file_upload'; data: { filename: string; size: number; mimetype: string }; context?: { ip_address?: string; user_agent?: string; session_id?: string; } }
  | { type: 'user_action'; data: Record<string, never>; context?: { ip_address?: string; user_agent?: string; session_id?: string; } };

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Get the authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    // Verify the JWT token
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      throw new Error('Invalid authentication token');
    }

    const requestData: SecurityValidationRequest = await req.json();
    
    // Check user role for authorization
    const { data: userRole, error: roleError } = await supabase.rpc('get_current_user_role');
    
    if (roleError) {
      throw new Error('Failed to get user role');
    }

    // Initialize security score
    let securityScore = 0;
    const warnings: string[] = [];
    let isBlocked = false;

    // Validate based on operation type
    switch (requestData.type) {
      case 'role_assignment':
        // Only admins can assign roles
        if (userRole !== 'admin') {
          isBlocked = true;
          warnings.push('Unauthorized role assignment attempt');
          securityScore = 90;
        }
        
        // Check for suspicious patterns
        if (requestData.data.role === 'admin') {
          securityScore += 30;
          warnings.push('Admin role assignment requires additional verification');
        }
        
        // Rate limiting check
        const { data: recentAssignments } = await supabase
          .from('security_logs')
          .select('created_at')
          .eq('user_id', user.id)
          .eq('event_type', 'role_assigned')
          .gte('created_at', new Date(Date.now() - 300000).toISOString()) // Last 5 minutes
          .limit(5);

        if (recentAssignments && recentAssignments.length >= 3) {
          isBlocked = true;
          securityScore = 85;
          warnings.push('Too many role assignments in short time period');
        }
        break;

      case 'sensitive_operation':
        // Log all sensitive operations
        securityScore += 20;
        
        // Check for automation patterns
        const userAgent = requestData.context?.user_agent || '';
        if (userAgent.includes('bot') || userAgent.includes('script') || !userAgent) {
          securityScore += 40;
          warnings.push('Potential automated access detected');
        }
        break;

      case 'file_upload': {
        // Validate file types and sizes
        const { filename, size, mimetype } = requestData.data;
        
        const allowedTypes = [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain',
          'image/jpeg',
          'image/png'
        ];
        
        if (!allowedTypes.includes(mimetype)) {
          isBlocked = true;
          securityScore = 70;
          warnings.push(`File type ${mimetype} not allowed`);
        }
        
        // Check file size (max 50MB)
        if (size > 50 * 1024 * 1024) {
          isBlocked = true;
          securityScore = 60;
          warnings.push('File size exceeds maximum limit');
        }
        
        // Check for suspicious file names
        const suspiciousPatterns = ['.exe', '.bat', '.cmd', '.scr', '.vbs', '.js'];
        if (suspiciousPatterns.some(pattern => filename.toLowerCase().includes(pattern))) {
          isBlocked = true;
          securityScore = 95;
          warnings.push('Suspicious file type detected');
        }
        break;
      }

      case 'user_action':
        // General user action validation
        securityScore = 10; // Base score for tracking
        break;
    }

    // Log the security validation event
    await supabase.rpc('log_security_event', {
      _user_id: user.id,
      _event_type: 'security_validation',
      _event_details: {
        validation_type: requestData.type,
        security_score: securityScore,
        warnings: warnings,
        blocked: isBlocked,
        request_data: requestData.data,
        context: requestData.context || {}
      },
      _ip_address: requestData.context?.ip_address || null,
      _user_agent: requestData.context?.user_agent || null,
      _session_id: requestData.context?.session_id || null,
      _risk_score: securityScore
    });

    // If high risk, create security alert
    if (securityScore >= 70) {
      await supabase
        .from('security_alerts')
        .insert({
          alert_type: 'high_risk_operation',
          severity: securityScore >= 90 ? 'critical' : 'high',
          title: `High Risk ${requestData.type} Detected`,
          description: `Security validation flagged operation: ${warnings.join(', ')}`,
          alert_details: {
            user_id: user.id,
            operation_type: requestData.type,
            security_score: securityScore,
            warnings: warnings
          },
          source_ip: requestData.context?.ip_address || null,
          user_id: user.id,
          status: 'open'
        });
    }

    return new Response(
      JSON.stringify({
        valid: !isBlocked,
        security_score: securityScore,
        warnings: warnings,
        blocked: isBlocked,
        user_role: userRole
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Security validation error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: error.message,
        valid: false,
        blocked: true,
        security_score: 100
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});