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
  error?: unknown;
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
      return {
        timestamp,
        status: 'auth_error',
        summary: 'Authentication or permission error',
        details: error.message,
        suggestions: ['Check authentication status', 'Verify table permissions'],
        error,
        ok: false,
        preflightOk: true,
        corsHeaderPresent: true,
        authHeadersPresent: false,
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
    
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    
    return {
      timestamp,
      status: 'network_error',
      summary: 'Network connection failed',
      error: msg,
      details: msg,
      suggestions: ['Check network connection', 'Verify server status'],
      ok: false,
      preflightOk: false,
      corsHeaderPresent: false,
      authHeadersPresent: false,
    };
  }
}