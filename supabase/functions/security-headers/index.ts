const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const securityHeaders = {
  // Content Security Policy
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://api.qrserver.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; '),
  
  // Security headers
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': [
    'camera=()',
    'microphone=()',
    'geolocation=()',
    'payment=()',
    'usb=()',
    'bluetooth=()',
    'magnetometer=()',
    'accelerometer=()',
    'gyroscope=()'
  ].join(', '),
  
  // Additional security headers
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { 
      headers: { 
        ...corsHeaders,
        ...securityHeaders
      } 
    })
  }

  try {
    const { url, method, headers: requestHeaders } = await req.json()
    
    // Basic request validation
    if (!url) {
      return new Response(
        JSON.stringify({ error: 'URL is required' }),
        {
          status: 400,
          headers: { 
            ...corsHeaders, 
            ...securityHeaders,
            'Content-Type': 'application/json' 
          }
        }
      )
    }

    // Rate limiting check for sensitive endpoints
    const sensitiveEndpoints = [
      '/auth/signin',
      '/auth/signup', 
      '/mfa/verify',
      '/reset-password'
    ]

    const isSensitive = sensitiveEndpoints.some(endpoint => url.includes(endpoint))
    
    // Additional headers for sensitive endpoints
    let additionalHeaders = {}
    if (isSensitive) {
      additionalHeaders = {
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    }

    // Check for suspicious patterns
    const suspiciousPatterns = [
      /<script/i,
      /javascript:/i,
      /on\w+=/i,
      /eval\(/i,
      /expression\(/i
    ]

    const userAgent = requestHeaders?.['user-agent'] || ''
    const referer = requestHeaders?.['referer'] || ''
    
    const hasSuspiciousContent = suspiciousPatterns.some(pattern => 
      pattern.test(url) || pattern.test(userAgent) || pattern.test(referer)
    )

    if (hasSuspiciousContent) {
      return new Response(
        JSON.stringify({ error: 'Suspicious content detected' }),
        {
          status: 400,
          headers: { 
            ...corsHeaders, 
            ...securityHeaders,
            ...additionalHeaders,
            'Content-Type': 'application/json' 
          }
        }
      )
    }

    // Return security headers configuration
    return new Response(
      JSON.stringify({ 
        success: true,
        headers: {
          ...securityHeaders,
          ...additionalHeaders
        },
        isSensitive,
        timestamp: new Date().toISOString()
      }),
      {
        status: 200,
        headers: { 
          ...corsHeaders, 
          ...securityHeaders,
          ...additionalHeaders,
          'Content-Type': 'application/json' 
        }
      }
    )

  } catch (error) {
    console.error('Security headers error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { 
          ...corsHeaders, 
          ...securityHeaders,
          'Content-Type': 'application/json' 
        }
      }
    )
  }
})