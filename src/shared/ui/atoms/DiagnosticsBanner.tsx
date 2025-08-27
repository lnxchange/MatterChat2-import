import React from 'react'
import { Button } from '@/components/ui/button'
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
      <div className="text-sm font-medium">Connectivity diagnostics</div>
      {corsLikely ? (
        <div className="text-sm">
          It looks like a browser preflight/CORS failure is preventing API calls. Try this curl from the terminal:
        </div>
      ) : (
        <div className="text-sm">An API request failed. Retry with exponential backoff or check service status.</div>
      )}

      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onRunDiagnostics}>Re-run</Button>
        <Button size="sm" variant="secondary" onClick={copyCurl}>{copied ? 'Copied' : 'Copy curl'}</Button>
        <div className="flex-1" />
        <Button size="sm" variant="ghost" onClick={onDismiss}>Dismiss</Button>
      </div>
    </div>
  )
}
