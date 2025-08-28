
import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { InvitationsList } from '@/components/dashboard/InvitationsList'

export default function DashboardInvitations() {
  const { user, loading: authLoading } = useAuth()

  if (authLoading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <ErrorBoundary>
      <div className="h-full flex flex-col">
        <InvitationsList />
      </div>
    </ErrorBoundary>
  )
}
