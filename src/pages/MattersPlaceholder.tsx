import React from 'react'
import { useParams } from 'react-router-dom'

export function MattersPage() {
  return <Placeholder title="Matters" />
}

export function MatterDetailsPage() {
  const { matterId } = useParams()
  return <Placeholder title={`Matter details ${matterId}`} />
}

function Placeholder({ title }: { title: string }) {
  return (
    <div className="p-6 space-y-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">Full matter functionality will be re-attached in a follow-up commit.</p>
    </div>
  )
}
