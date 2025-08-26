import React, { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AppShell } from '@/shared/ui/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'

export default function DashboardEnterprise() {
  const { user } = useAuth()
  const userId = user?.id
  const [params] = useSearchParams()
  const scope = (params.get('scope') || 'engagements') as 'engagements' | 'proposals' | 'matters' | 'finance'

  const [kpi, setKpi] = useState({ openEngagements: null as number | null, awaitingResponses: null as number | null, netBalanceDisplay: '—', reconQueue: null as number | null })
  const [jobs, setJobs] = useState<any[]>([])
  const [responses, setResponses] = useState<any[]>([])
  const [activity, setActivity] = useState<any[]>([])
  const [audit, setAudit] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    let cancel = false
    async function load() {
      setLoading(true)
      try {
        const [k1, k2, notif, jobsRes, respRes, auditRes] = await Promise.all([
          supabase.from('jobs').select('id', { count: 'exact', head: true }).or(`posted_by.eq.${userId},assigned_to.eq.${userId}`),
          supabase.from('job_responses').select('id', { count: 'exact', head: true }).eq('lawyer_id', userId),
          supabase.from('notifications').select('id,title,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(5),
          supabase.from('jobs').select('id,job_title,job_status,posted_date').or(`posted_by.eq.${userId},assigned_to.eq.${userId}`).order('posted_date', { ascending: false }).limit(20),
          supabase.from('job_responses').select('id,proposal_status,updated_at,job_id').eq('lawyer_id', userId).order('updated_at', { ascending: false }).limit(20),
          supabase.from('document_audit_log').select('id,action,created_at').order('created_at', { ascending: false }).limit(5),
        ])
        if (!cancel) {
          setKpi({
            openEngagements: typeof k1.count === 'number' ? k1.count : 0,
            awaitingResponses: typeof k2.count === 'number' ? k2.count : 0,
            netBalanceDisplay: '—',
            reconQueue: 0,
          })
          setJobs(jobsRes.data ?? [])
          setResponses(respRes.data ?? [])
          setActivity(notif.data ?? [])
          setAudit(auditRes.data ?? [])
        }
      } catch {
        if (!cancel) { setKpi({ openEngagements: 0, awaitingResponses: 0, netBalanceDisplay: '—', reconQueue: 0 }); setJobs([]); setResponses([]); setActivity([]); setAudit([]) }
      } finally { if (!cancel) setLoading(false) }
    }
    load()
    return () => { cancel = true }
  }, [userId])

  const matters = useMemo(() => jobs.filter(j => ['in_progress', 'confirmed', 'active'].includes((j.job_status || '').toLowerCase())), [jobs])

  const unified = useMemo(() => [
    ...jobs.map((j: any) => ({ kind: 'engagement', id: j.id, title: j.job_title || 'Untitled', status: j.job_status, href: `/jobs/${j.id}`, date: j.posted_date })),
    ...responses.map((r: any) => ({ kind: 'proposal', id: r.id, title: 'Response to job', status: r.proposal_status, href: `/jobs/${r.job_id}`, date: r.updated_at })),
    ...matters.map((m: any) => ({ kind: 'matter', id: m.id, title: m.job_title || 'Matter', status: m.job_status, href: `/jobs/${m.id}`, date: m.posted_date })),
  ], [jobs, responses, matters])

  const scoped = useMemo(() => {
    switch (scope) {
      case 'proposals': return unified.filter(i => i.kind === 'proposal')
      case 'matters': return unified.filter(i => i.kind === 'matter')
      case 'finance': return []
      default: return unified.filter(i => i.kind === 'engagement')
    }
  }, [scope, unified])

  const scopeLabel = { engagements: 'Engagements', proposals: 'Proposals', matters: 'Matters', finance: 'Finance' }[scope]

  // Recently posted: keep a short discovery slice when viewing engagements
  const recentlyPosted = useMemo(() => (scope === 'engagements' ? jobs.slice(0, 5) : []), [scope, jobs])

  return (
    <AppShell>
      <section className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <KpiCard title="Open engagements" value={formatCount(kpi.openEngagements, loading)} caption="Active matters" />
          <KpiCard title="Awaiting responses" value={formatCount(kpi.awaitingResponses, loading)} caption="Counteroffers / proposals" />
          <KpiCard title="Net balance" value={kpi.netBalanceDisplay} caption="Owed – Due (auto‑netting)" />
          <KpiCard title="Reconciliation queue" value={formatCount(kpi.reconQueue, loading)} caption="Payments to settle" />
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>My work — {scopeLabel}</CardTitle>
              <p className="text-sm text-muted-foreground">Actionable items filtered by {scopeLabel.toLowerCase()}</p>
            </div>
            <Button asChild><Link to="/post-job">Post job</Link></Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-sm text-muted-foreground">Loading…</div>
            ) : scoped.length ? (
              <ul className="divide-y">
                {scoped.map((w) => (
                  <li key={`${w.kind}-${w.id}`} className="py-2 flex items-center justify-between">
                    <Link to={w.href} className="font-medium hover:underline truncate mr-3">{w.title}</Link>
                    <span className="text-xs text-muted-foreground">{w.status ?? ''}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted-foreground">No items in {scopeLabel.toLowerCase()}.</div>
            )}
          </CardContent>
        </Card>

        {recentlyPosted.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recently posted</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {recentlyPosted.map((j) => (
                  <li key={`recent-${j.id}`} className="py-2 flex items-center justify-between">
                    <Link to={`/jobs/${j.id}`} className="hover:underline truncate mr-3">{j.job_title || 'Untitled'}</Link>
                    <span className="text-xs text-muted-foreground">{j.job_status ?? ''}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Compliance & audit</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-medium mb-2">Compliance prompts</div>
                <div className="text-sm text-muted-foreground">No outstanding prompts.</div>
              </div>
              <div>
                <div className="text-sm font-medium mb-2">Recent audit log</div>
                {audit?.length ? (
                  <ul className="text-sm space-y-2">
                    {audit.map(a => (
                      <li key={a.id} className="flex items-center justify-between">
                        <span className="truncate mr-3">{a.action}</span>
                        <span className="text-xs text-muted-foreground">{a.created_at && new Date(a.created_at).toLocaleString()}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-sm text-muted-foreground">No recent audit events.</div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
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
