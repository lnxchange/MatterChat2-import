
import React, { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'
import { Mail } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { JobInvitationsSection } from '@/components/dashboard/JobInvitationsSection'

export default function DashboardInvitations() {
  const { user, loading: authLoading } = useAuth()
  const [invitationsCount, setInvitationsCount] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    
    let mounted = true

    async function fetchInvitationsCount() {
      try {
        // Get user's profile ID
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', user.id)
          .single()

        if (profileError || !profile) {
          throw new Error('User profile not found')
        }

        const { count, error } = await supabase
          .from('job_distributions')
          .select('*', { count: 'exact', head: true })
          .eq('member_id', profile.id)

        if (mounted) {
          setInvitationsCount(count || 0)
        }
      } catch (error) {
        console.error('Error fetching invitations count:', error)
        if (mounted) {
          setInvitationsCount(0)
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }
    
    fetchInvitationsCount()
    return () => { mounted = false }
  }, [user])

  if (authLoading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <ErrorBoundary>
      <div className="p-6 space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center space-x-2">
                <Mail className="h-5 w-5" />
                <span>Job Invitations</span>
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {loading ? 'Loading...' : `${invitationsCount} invitation${invitationsCount !== 1 ? 's' : ''} requiring your attention`}
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <JobInvitationsSection />
          </CardContent>
        </Card>
      </div>
    </ErrorBoundary>
  )
}
