import React, { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '@/shared/ui/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'
import { FileText, AlertTriangle, Shield } from 'lucide-react'

export default function DashboardEnterprise() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const [searchParams] = useSearchParams()
  const scope = searchParams.get('scope') || 'engagements'

  const [kpis, setKpis] = useState({ 
    openEngagements: null as number | null, 
    awaitingResponses: null as number | null, 
    netBalance: null as number | null, 
    reconciliationQueue: null as number | null 
  })
  const [worklist, setWorklist] = useState<any[]>([])
  const [auditEntries, setAuditEntries] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    let mounted = true

    async function fetchData() {
      setLoading(true)
      try {
        // Load enterprise KPIs
        const [
          { count: engagements },
          { count: responses },
          { data: matters },
          { data: auditData }
        ] = await Promise.all([
          supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('posted_by', userId),
          supabase.from('job_responses').select('id', { count: 'exact', head: true }).eq('lawyer_id', userId),
          supabase.from('matters').select('id').eq('instructing_lawyer_id', userId),
          supabase.from('document_audit_log').select('id,action_type,performed_at,details').order('performed_at', { ascending: false }).limit(5)
        ])

        // Fetch scoped work items based on current scope
        let scopedWorklist: any[] = []
        
        switch (scope) {
          case 'engagements':
            const { data: engagementJobs } = await supabase
              .from('jobs')
              .select('id,job_title,job_status,posted_date')
              .eq('posted_by', userId)
              .or('job_status.eq.open,job_status.eq.posted')
              .limit(10)
            scopedWorklist = (engagementJobs ?? []).map(j => ({
              type: 'Engagement',
              primary: j.job_title || 'Untitled',
              status: j.job_status,
              link: `/jobs/${j.id}`,
              date: j.posted_date,
            }))
            break
            
          case 'proposals':
            const { data: proposalResponses } = await supabase
              .from('job_responses')
              .select('id,status,created_at,job_id,jobs(job_title)')
              .eq('lawyer_id', userId)
              .order('created_at', { ascending: false })
              .limit(10)
            scopedWorklist = (proposalResponses ?? []).map(r => ({
              type: 'Proposal',
              primary: r.jobs?.job_title || 'Proposal response',
              status: r.status,
              link: `/job-response/${r.id}`,
              date: r.created_at,
            }))
            break
            
          case 'matters':
            const { data: matterData } = await supabase
              .from('matters')
              .select('id,created_at,job_id,jobs(job_title)')
              .eq('instructing_lawyer_id', userId)
              .order('created_at', { ascending: false })
              .limit(10)
            scopedWorklist = (matterData ?? []).map(m => ({
              type: 'Matter',
              primary: m.jobs?.job_title || 'Matter',
              status: 'active',
              link: `/matters/${m.id}`,
              date: m.created_at,
            }))
            break
            
          case 'finance':
            // Mock finance data for now
            scopedWorklist = [
              { type: 'Invoice', primary: 'Invoice #INV-001', status: 'pending', link: '#', date: new Date().toISOString() },
              { type: 'Payment', primary: 'Client payment received', status: 'completed', link: '#', date: new Date().toISOString() },
            ]
            break
        }

        if (mounted) {
          setKpis({
            openEngagements: typeof engagements === 'number' ? engagements : 0,
            awaitingResponses: typeof responses === 'number' ? responses : 0,
            netBalance: 15750.00, // Mock data
            reconciliationQueue: 3, // Mock data
          })
          setWorklist(scopedWorklist)
          setAuditEntries(auditData ?? [])
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error)
        if (mounted) {
          setKpis({ openEngagements: 0, awaitingResponses: 0, netBalance: 0, reconciliationQueue: 0 })
          setWorklist([])
          setAuditEntries([])
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }
    fetchData()
    return () => { mounted = false }
  }, [userId, scope])

  const scopeDisplayNames = {
    engagements: 'Engagements',
    proposals: 'Proposals', 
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
    <AppShell>
      <div className="p-6 space-y-6">
        {/* Enterprise KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard 
            title="Open engagements" 
            value={formatCount(kpis.openEngagements, loading)} 
            caption="Active job postings" 
          />
          <KpiCard 
            title="Awaiting responses" 
            value={formatCount(kpis.awaitingResponses, loading)} 
            caption="Proposals pending review" 
          />
          <KpiCard 
            title="Net balance" 
            value={loading ? '—' : `$${kpis.netBalance?.toLocaleString() || '0'}`} 
            caption="Available funds" 
          />
          <KpiCard 
            title="Reconciliation queue" 
            value={formatCount(kpis.reconciliationQueue, loading)} 
            caption="Items requiring review" 
          />
        </div>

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
            {loading ? (
              <div className="text-sm text-muted-foreground">Loading…</div>
            ) : worklist.length ? (
              <div className="space-y-3">
                {worklist.map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition-colors">
                    <div className="flex items-center space-x-3">
                      <Badge variant="outline" className="text-xs">
                        {item.type}
                      </Badge>
                      <Link to={item.link} className="font-medium hover:underline">
                        {item.primary}
                      </Link>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                      <span className="capitalize">{item.status}</span>
                      <span>•</span>
                      <span>{new Date(item.date).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground text-center py-8">
                All caught up. No {currentScopeDisplay.toLowerCase()} need your attention right now.
              </div>
            )}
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
            {auditEntries.length ? (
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
    </AppShell>
  )
}

function KpiCard({ title, value, caption }: { title: string; value: string; caption?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold leading-tight">{value}</div>
        {caption ? <div className="text-xs text-muted-foreground mt-1">{caption}</div> : null}
      </CardContent>
    </Card>
  )
}

function formatCount(v: number | null, loading: boolean): string {
  if (loading) return '—'
  if (v == null) return '0'
  return String(v)
}

