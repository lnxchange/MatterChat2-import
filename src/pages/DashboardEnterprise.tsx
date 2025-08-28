
import React, { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'
import { FileText, AlertTriangle, Shield, Mail } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { MyJobPostingsSection } from '@/components/dashboard/MyJobPostingsSection'
import { ActiveNegotiationsSection } from '@/components/dashboard/ActiveNegotiationsSection'
import { FinancialOverview } from '@/components/dashboard/FinancialOverview'
import { MyMattersSection } from '@/components/dashboard/MyMattersSection'
import { PendingChangeRequestsWidget } from '@/components/dashboard/PendingChangeRequestsWidget'

// Feature toggle for parity mode - can quickly revert if issues found
const ENTERPRISE_PARITY_MODE = true

export default function DashboardEnterprise() {
  const { user, loading: authLoading } = useAuth()
  const [searchParams] = useSearchParams()
  const scope = searchParams.get('scope') || 'engagements'
  
  const [auditEntries, setAuditEntries] = useState<any[]>([])
  const [auditLoading, setAuditLoading] = useState(true)

  // Load audit data (not covered by dashboard stats)
  useEffect(() => {
    if (!user) return
    
    let mounted = true

    async function fetchAuditData() {
      try {
        const { data: auditData } = await supabase
          .from('document_audit_log')
          .select('id,action_type,performed_at,details')
          .order('performed_at', { ascending: false })
          .limit(5)

        if (mounted) {
          setAuditEntries(auditData ?? [])
        }
      } catch (error) {
        console.error('Error fetching audit data:', error)
        if (mounted) {
          setAuditEntries([])
        }
      } finally {
        if (mounted) setAuditLoading(false)
      }
    }
    
    fetchAuditData()
    return () => { mounted = false }
  }, [user])

  const scopeDisplayNames = {
    engagements: 'My Job Postings',
    proposals: 'Negotiations',
    matters: 'Matters',
    finance: 'Finance'
  }
  
  const currentScopeDisplay = scopeDisplayNames[scope as keyof typeof scopeDisplayNames] || 'Engagements'

  if (authLoading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <ErrorBoundary>
      <div className="p-6 space-y-6">
        {/* Quick Access to Job Invitations */}
        {scope !== 'invitations' && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Mail className="h-5 w-5 text-amber-600" />
                  <div>
                    <h3 className="font-medium text-amber-900">Job Invitations</h3>
                    <p className="text-sm text-amber-700">Check your pending job invitations</p>
                  </div>
                </div>
                <Button asChild variant="outline" size="sm" className="border-amber-300 text-amber-700 hover:bg-amber-100">
                  <Link to="/dashboard-invitations">View Invitations</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* My Work - Scoped by sidebar selection */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>My work — {currentScopeDisplay}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {scope === 'finance' ? 'Financial transactions and billing' : `${currentScopeDisplay} requiring your attention`}
              </p>
            </div>
            <Button asChild>
              <Link to="/post-job">Post job</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {renderScopedContent(scope)}
          </CardContent>
        </Card>

        {/* Compliance & Audit */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Shield className="h-5 w-5" />
              <span>Compliance & audit</span>
            </CardTitle>
            <p className="text-sm text-muted-foreground">Recent audit activity and compliance monitoring</p>
          </CardHeader>
          <CardContent>
            {auditLoading ? (
              <div className="text-sm text-muted-foreground">Loading audit data...</div>
            ) : auditEntries.length ? (
              <div className="space-y-2">
                {auditEntries.map((entry: any) => (
                  <div key={entry.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div className="flex items-center space-x-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium capitalize">
                        {entry.action_type?.replace('_', ' ') || 'System action'}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(entry.performed_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <AlertTriangle className="h-4 w-4" />
                <span>No recent audit activity</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ErrorBoundary>
  )

  // Render scoped content using existing Dashboard components
  function renderScopedContent(scope: string) {
    if (!ENTERPRISE_PARITY_MODE) {
      return (
        <div className="text-sm text-muted-foreground text-center py-8">
          Legacy mode - scoped content disabled
        </div>
      )
    }

    switch (scope) {
      case 'engagements':
        return <MyJobPostingsSection />
      
      case 'proposals': 
        return <ActiveNegotiationsSection />
      
      case 'matters':
        return (
          <div className="space-y-6">
            <MyMattersSection />
            <div className="border-t pt-6">
              <h3 className="text-sm font-medium mb-4 text-muted-foreground">Pending Change Requests</h3>
              <PendingChangeRequestsWidget hideWhenEmpty={false} />
            </div>
          </div>
        )
      
      case 'finance':
        return (
          <div className="space-y-4">
            <div className="border rounded-lg p-4">
              <h3 className="text-lg font-medium mb-4">Financial Overview</h3>
              <FinancialOverview />
            </div>
          </div>
        )
      
      default:
        return (
          <div className="text-sm text-muted-foreground text-center py-8">
            All caught up. No {currentScopeDisplay.toLowerCase()} need your attention right now.
          </div>
        )
    }
  }
}
