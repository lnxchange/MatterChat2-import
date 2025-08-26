import React from 'react'
import { Button } from '@/shared/ui/atoms/Button'
import type { DiagnosticsReport } from '@/shared/services/diagnostics'

export type DiagnosticsBannerProps = {
  report: DiagnosticsReport
  onRunDiagnostics?: () => void
  onDismiss?: () => void
}

function buildCurl(): string {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '') + '/rest/v1/jobs?select=id&limit=1'
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''
  const origin = window.location.origin
  return [
    'curl',
    `-H "Origin: ${origin}"`,
    `-H "apikey: ${key}"`,
    `-H "Authorization: Bearer ${key}"`,
    `'"' + url + '"'`,
  ].join(' ')
}

export function DiagnosticsBanner({ report, onRunDiagnostics, onDismiss }: DiagnosticsBannerProps) {
  const [copied, setCopied] = React.useState(false)
  const corsLikely = !report.preflightOk || !report.corsHeaderPresent

  async function copyCurl() {
    try {
      await navigator.clipboard.writeText(buildCurl())
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <div className="border border-amber-300 bg-amber-50 text-amber-900 rounded p-3 flex flex-col gap-2">
      <div className="font-medium">Connectivity diagnostics</div>
      {corsLikely ? (
        <div>
          Potential browser CORS/preflight block detected. Try an Incognito window, disable extensions, or test with the curl command below.
        </div>
      ) : (
        <div>
          Backend reached. {report.errorMessage ? `Error: ${report.errorMessage}` : 'No error reported.'}
        </div>
      )}
      <div className="flex gap-2">
        {onRunDiagnostics && (
          <Button variant="primary" onClick={onRunDiagnostics}>Run diagnostics</Button>
        )}
        <Button variant="secondary" onClick={copyCurl}>{copied ? 'Copied' : 'Copy curl'}</Button>
        {onDismiss && (
          <Button variant="secondary" onClick={onDismiss}>Dismiss</Button>
        )}
      </div>
    </div>
  )
}
