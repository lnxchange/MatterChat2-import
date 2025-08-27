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