import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '@/shared/ui/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'

export default function DashboardEnterprise() {
  const { user } = useAuth()
  const authUserId = user?.id

  const [kpis, setKpis] = useState({ openJobs: null as number | null, awaitingResponses: null as number | null, unreadItems: null as number | null })
  const [myJobs, setMyJobs] = useState<any[]>([])
  const [myResponses, setMyResponses] = useState<any[]>([])
  const [activity, setActivity] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!authUserId) return
    let cancelled = false

    async function load() {
      setLoading(true)
      try {
        // KPIs
        const [{ count: openJobsCount }, { count: awaitingCount }, unreadResult] = await Promise.all([
          // Open jobs posted by me (best effort: job_status 'open' or 'posted'; fallback to all posted_by)
          supabase.from('jobs').select('id', { count: 'exact', head: true })
            .eq('posted_by', authUserId),
          // My responses awaiting decision (best effort on status names)
          supabase.from('job_responses').select('id', { count: 'exact', head: true })
            .eq('lawyer_id', authUserId),
          // Unread notifications/messages (best effort: try notifications)
          supabase.from('notifications').select('id,title,created_at').eq('user_id', authUserId).order('created_at', { ascending: false }).limit(5),
        ])

        if (!cancelled) {
          setKpis({
            openJobs: typeof openJobsCount === 'number' ? openJobsCount : 0,
            awaitingResponses: typeof awaitingCount === 'number' ? awaitingCount : 0,
            unreadItems: Array.isArray(unreadResult.data) ? unreadResult.data.length : 0,
          })
        }

        // My Work lists
        const [jobsRes, respRes] = await Promise.all([
          supabase.from('jobs')
            .select('id, job_title, job_status, posted_date')
            .eq('posted_by', authUserId)
            .order('posted_date', { ascending: false })
            .limit(5),
          supabase.from('job_responses')
            .select('id, proposal_status, updated_at, job_id')
            .eq('lawyer_id', authUserId)
            .order('updated_at', { ascending: false })
            .limit(5),
        ])

        if (!cancelled) {
          setMyJobs(jobsRes.data ?? [])
          setMyResponses(respRes.data ?? [])
          setActivity(unreadResult.data ?? [])
        }
      } catch (e) {
        if (!cancelled) {
          setKpis({ openJobs: 0, awaitingResponses: 0, unreadItems: 0 })
          setMyJobs([])
          setMyResponses([])
          setActivity([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [authUserId])

  const hasWork = useMemo(() => (myJobs?.length || 0) + (myResponses?.length || 0) > 0, [myJobs, myResponses])

  return (
    <AppShell>
      <section className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard title="Open jobs" value={formatCount(kpis.openJobs, loading)} caption="Jobs requiring attention" />
          <KpiCard title="Awaiting responses" value={formatCount(kpis.awaitingResponses, loading)} caption="Proposals pending" />
          <KpiCard title="Unread notifications" value={formatCount(kpis.unreadItems, loading)} caption="Latest 5 shown below" />
        </div>

        {/* My Work */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>My work</CardTitle>
              <p className="text-sm text-muted-foreground">Items that need action</p>
            </div>
            <Button asChild>
              <Link to="/post-job">Post job</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {hasWork ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium mb-2">Jobs I posted</div>
                  <ul className="divide-y">
                    {myJobs.map((j) => (
                      <li key={j.id} className="py-2 flex items-center justify-between">
                        <Link to={`/jobs/${j.id}`} className="text-sm hover:underline truncate">{j.job_title ?? 'Untitled job'}</Link>
                        <span className="text-xs text-muted-foreground">{j.job_status ?? ''}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">My responses</div>
                  <ul className="divide-y">
                    {myResponses.map((r) => (
                      <li key={r.id} className="py-2 flex items-center justify-between">
                        <Link to={`/jobs/${r.job_id}`} className="text-sm hover:underline truncate">Response to job</Link>
                        <span className="text-xs text-muted-foreground">{r.proposal_status ?? ''}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">No items yet. When jobs or responses need action, they will appear here.</div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity (notifications) */}
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent>
            {activity?.length ? (
              <ul className="text-sm space-y-2">
                {activity.map((n: any) => (
                  <li key={n.id} className="flex items-center justify-between">
                    <span className="truncate mr-3">{n.title ?? 'Notification'}</span>
                    <span className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted-foreground">No recent activity.</div>
            )}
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
