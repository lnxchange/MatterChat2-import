import React from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '@/shared/ui/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function DashboardEnterprise() {
  return (
    <AppShell>
      <section className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard title="Open jobs" value="—" caption="Jobs requiring attention" />
          <KpiCard title="Awaiting responses" value="—" caption="Proposals pending" />
          <KpiCard title="Unread messages" value="—" caption="Since last login" />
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
            <div className="text-sm text-muted-foreground">No items yet. When jobs or messages need action, they will appear here.</div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="text-sm text-muted-foreground space-y-2">
              <li>No recent activity.</li>
            </ul>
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
