/**
 * Supabase connectivity diagnostics
 * Helps identify network, CORS, auth, and RLS issues
 */

import { supabase } from '@/integrations/supabase/client';

export interface DiagnosticsReport {
  timestamp: string;
  status: 'success' | 'network_error' | 'auth_error' | 'rls_error' | 'unknown_error';
  summary: string;
  details: string;
  suggestions: string[];
  error?: any;
  // Additional technical diagnostics from main branch
  ok: boolean;
  preflightOk: boolean;
  corsHeaderPresent: boolean;
  authHeadersPresent: boolean;
}

export async function runSupabaseDiagnostics(): Promise<DiagnosticsReport> {
  const timestamp = new Date().toISOString();
  
  try {
    // Test basic connectivity with a minimal query
    const { data, error } = await supabase
      .from('jobs')
      .select('id')
      .limit(1);
    
    if (error) {
      const analyzed = analyzeSupabaseError(error, timestamp);
      return {
        ...analyzed,
        ok: false,
        preflightOk: true,
        corsHeaderPresent: true,
        authHeadersPresent: analyzed.status !== 'auth_error',
      };
    }
    
    return {
      timestamp,
      status: 'success',
      summary: 'Connection successful',
      details: 'Successfully connected to Supabase and retrieved data.',
      suggestions: [],
      ok: true,
      preflightOk: true,
      corsHeaderPresent: true,
      authHeadersPresent: true,
    };
    
  } catch (error: any) {
    const analyzed = analyzeNetworkError(error, timestamp);
    const msg = error?.message || String(error);
    const looksLikeCors = /Failed to fetch|NetworkError|TypeError/.test(msg);
    
    return {
      ...analyzed,
      ok: false,
      preflightOk: !looksLikeCors,
      corsHeaderPresent: !looksLikeCors,
      authHeadersPresent: false,
    };
  }
}

function analyzeSupabaseError(error: any, timestamp: string): Omit<DiagnosticsReport, 'ok' | 'preflightOk' | 'corsHeaderPresent' | 'authHeadersPresent'> {
  const { code, message, details } = error;
  
  // Authentication errors
  if (code === 'PGRST401' || message?.includes('JWT')) {
    return {
      timestamp,
      status: 'auth_error',
      summary: 'Authentication required',
      details: `Authentication error: ${message}`,
      suggestions: [
        'Sign in to your account',
        'Refresh the page if you were recently signed in',
        'Clear browser cache and cookies',
      ],
      error
    };
  }
  
  // RLS policy errors
  if (code === 'PGRST116' || message?.includes('RLS') || message?.includes('policy')) {
    return {
      timestamp,
      status: 'rls_error',
      summary: 'Permission denied',
      details: `Row Level Security policy blocked access: ${message}`,
      suggestions: [
        'Verify you have proper permissions for this data',
        'Contact support if you believe this is an error',
      ],
      error
    };
  }
  
  // Connection/network errors from Supabase
  if (code === 'PGRST301' || message?.includes('connection')) {
    return {
      timestamp,
      status: 'network_error',
      summary: 'Database connection failed',
      details: `Database connection error: ${message}`,
      suggestions: [
        'Check your internet connection',
        'Try refreshing the page',
        'Disable browser extensions that might block requests',
      ],
      error
    };
  }
  
  return {
    timestamp,
    status: 'unknown_error',
    summary: 'Unexpected database error',
    details: `Database error: ${message || 'Unknown error'}`,
    suggestions: [
      'Try refreshing the page',
      'Contact support if the problem persists',
    ],
    error
  };
}

function analyzeNetworkError(error: any, timestamp: string): Omit<DiagnosticsReport, 'ok' | 'preflightOk' | 'corsHeaderPresent' | 'authHeadersPresent'> {
  const message = error.message || error.toString();
  
  // CORS errors
  if (message.includes('CORS') || message.includes('Access-Control-Allow-Origin')) {
    return {
      timestamp,
      status: 'network_error',
      summary: 'Network request blocked',
      details: 'Browser blocked the request due to CORS policy or security restrictions.',
      suggestions: [
        'Disable browser extensions (especially ad blockers, privacy tools)',
        'Try in incognito/private browsing mode',
        'Clear browser cache and reload',
        'Check if corporate firewall is blocking requests',
      ],
      error
    };
  }
  
  // Network failures
  if (message.includes('net::ERR_FAILED') || message.includes('TypeError') && message.includes('fetch')) {
    return {
      timestamp,
      status: 'network_error',
      summary: 'Network connection failed',
      details: 'Unable to connect to the server. This could be a network or browser issue.',
      suggestions: [
        'Check your internet connection',
        'Disable VPN or proxy if enabled',
        'Try in a different browser or incognito mode',
        'Disable browser extensions that might interfere',
      ],
      error
    };
  }
  
  return {
    timestamp,
    status: 'unknown_error',
    summary: 'Unexpected error',
    details: `Unknown error occurred: ${message}`,
    suggestions: [
      'Try refreshing the page',
      'Check browser console for more details',
      'Contact support if the problem persists',
    ],
    error
  };
}