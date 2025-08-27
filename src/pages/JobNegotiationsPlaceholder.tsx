import React from 'react'
import { useParams } from 'react-router-dom'

// Consolidated placeholder implementations for negotiation-related pages migrated from dev.
// These keep routing functional within the AppShell while the full logic/components are ported.

export function JobResponse() {
  const { jobId } = useParams()
  return <Placeholder title={`Respond to job ${jobId}`} />
}

export function JobResponses() {
  const { jobId } = useParams()
  return <Placeholder title={`Responses for job ${jobId}`} />
}

export function JobNegotiation() {
  const { jobId, responseId } = useParams()
  return <Placeholder title={`Negotiation for job ${jobId}, response ${responseId}`} />
}

export function JobPosterNegotiation() {
  const { jobId, responseId } = useParams()
  return <Placeholder title={`Poster negotiation for job ${jobId}, response ${responseId}`} />
}

function Placeholder({ title }: { title: string }) {
  return (
    <div className="p-6 space-y-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">Detailed functionality will be restored after full component migration.</p>
    </div>
  )
}
