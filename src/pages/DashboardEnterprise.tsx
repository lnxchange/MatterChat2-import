import React, { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Navigation from '@/components/Navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'

export default function DashboardEnterprise() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id

  const [kpis, setKpis] = useState({ openJobs: null as number | null, awaitingResponses: null as number | null, unread: null as number | null })
  const [worklist, setWorklist] = useState<any[]>([])
  const [activity, setActivity] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    let mounted = true

    async function fetchData() {
      setLoading(true)
      try {
        // Load top KPIs
        const [{ count: jobs }, { count: responses }, { data: notifications }] = await Promise.all([
          supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('posted_by', userId),
          supabase.from('job_responses').select('id', { count: 'exact', head: true }).eq('lawyer_id', userId),
          supabase.from('notifications').select('id,title,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(5),
        ])

        // My work: action items
        const { data: needActionJobs } = await supabase
          .from('jobs')
          .select('id,job_title,job_status,posted_date')
          .eq('posted_by', userId)
          .or('job_status.eq.open,job_status.eq.posted')
          .limit(5)

        const { data: needActionResponses } = await supabase
          .from('job_responses')
          .select('id,status,created_at,job_id')
          .eq('lawyer_id', userId)
          .order('created_at', { ascending: false })
          .limit(5)

        if (mounted) {
          setKpis({
            openJobs: typeof jobs === 'number' ? jobs : 0,
            awaitingResponses: typeof responses === 'number' ? responses : 0,
            unread: Array.isArray(notifications) ? notifications.length : 0,
          })
          setWorklist([
            ...(needActionJobs ?? []).map(j => ({
              type: 'Job',
              primary: j.job_title || 'Untitled',
              status: j.job_status,
              link: `/jobs/${j.id}`,
              date: j.posted_date,
            })),
            ...(needActionResponses ?? []).map(r => ({
              type: 'Response',
              primary: 'Response to job',
              status: r.status,
              link: `/jobs/${r.job_id}`,
              date: r.created_at,
            })),
          ])
          setActivity(notifications ?? [])
        }
      } catch {
        if (mounted) {
          setKpis({ openJobs: 0, awaitingResponses: 0, unread: 0 })
          setWorklist([])
          setActivity([])
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }
    fetchData()
    return () => { mounted = false }
  }, [userId])

  // For progressive disclosure; reveal if >5 items, allow expand/collapse
  const showMoreActivity = activity.length > 3
  const [expandActivity, setExpandActivity] = useState(false)
  const shortActivity = activity.slice(0, expandActivity ? 5 : 3)

  if (authLoading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        {/* Top actionable KPIs */}
        <section className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard title="Open jobs" value={formatCount(kpis.openJobs, loading)} caption="Jobs requiring attention" />
            <KpiCard title="Awaiting responses" value={formatCount(kpis.awaitingResponses, loading)} caption="Proposals pending" />
            <KpiCard title="Unread notifications" value={formatCount(kpis.unread, loading)} caption="Latest shown below" />
          </div>

          {/* My Work: focused, actionable, not clutter */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>My work</CardTitle>
                <p className="text-sm text-muted-foreground">Top actionable items for you</p>
              </div>
              <Button asChild>
                <Link to="/post-job">Post job</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-sm text-muted-foreground">Loading…</div>
              ) : worklist.length ? (
                <ul className="divide-y">
                  {worklist.map((w, i) => (
                    <li key={i} className="py-2 flex items-center justify-between">
                      <Link to={w.link} className="font-medium hover:underline">
                        {w.primary}
                      </Link>
                      <span className="ml-4 text-xs text-muted-foreground">{w.status}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm text-muted-foreground">
                  All caught up. No items need your attention right now.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent activity (progressive disclosure, never more than 5) */}
          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
            </CardHeader>
            <CardContent>
              {shortActivity.length ? (
                <ul className="text-sm space-y-2">
                  {shortActivity.map((n: any) => (
                    <li key={n.id} className="flex items-center justify-between">
                      <span className="truncate mr-3">{n.title ?? 'Notification'}</span>
                      <span className="text-xs text-muted-foreground">{n.created_at && new Date(n.created_at).toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm text-muted-foreground">No recent notifications.</div>
              )}
              {showMoreActivity && !expandActivity && (
                <Button variant="secondary" size="sm" className="mt-2" onClick={() => setExpandActivity(true)}>
                  Show more
                </Button>
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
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

