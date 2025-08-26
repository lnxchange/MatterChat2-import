import { supabase } from '@/shared/services/supabaseClient'

export type DiagnosticsReport = {
  ok: boolean
  preflightOk: boolean
  corsHeaderPresent: boolean
  authHeadersPresent: boolean
  errorMessage?: string
}

export async function runSupabaseDiagnostics(): Promise<DiagnosticsReport> {
  try {
    // Try a lightweight query via supabase-js (will do preflight in browser)
    const { error } = await supabase.from('jobs').select('id').limit(1)
    // If error exists with status, it reached backend; not a CORS block
    if (error) {
      return {
        ok: false,
        preflightOk: true,
        corsHeaderPresent: true,
        authHeadersPresent: true,
        errorMessage: `${error.code ?? 'ERR'}: ${error.message}`,
      }
    }
    return { ok: true, preflightOk: true, corsHeaderPresent: true, authHeadersPresent: true }
  } catch (e: any) {
    // Browser CORS/preflight/network errors usually throw TypeError without response
    const msg = e?.message || String(e)
    const looksLikeCors = /Failed to fetch|NetworkError|TypeError/.test(msg)
    return {
      ok: false,
      preflightOk: !looksLikeCors ? true : false,
      corsHeaderPresent: !looksLikeCors ? true : false,
      authHeadersPresent: false,
      errorMessage: msg,
    }
  }
}
