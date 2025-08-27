import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BUILD_STAMP } from '@/shared/lib/buildInfo'

// Enterprise app shell with persistent left sidebar and compact top bar.
// Now includes a Dashboard group with sub-links that replace on-page tabs.
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex bg-background text-foreground" data-shell="enterprise">
      <SidebarNav />
      <div className="flex-1 flex flex-col min-w-0">
        <TopAppBar />
        <main className="p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}

function SidebarNav() {
  const location = useLocation()

  const primary = [
    { to: '/', label: 'Home' },
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/jobs', label: 'Jobs Board' },
    { to: '/members', label: 'Member Directory' },
    { to: '/settings', label: 'Account Settings' },
    { to: '/payments', label: 'Payments' },
    { to: '/notifications', label: 'Notifications' },
  ]

  const scopes = [
    { to: '/dashboard-enterprise?scope=engagements', label: 'Engagements' },
    { to: '/dashboard-enterprise?scope=proposals', label: 'Proposals' },
    { to: '/dashboard-enterprise?scope=matters', label: 'Matters' },
    { to: '/dashboard-enterprise?scope=finance', label: 'Finance' },
  ]

  const isActive = (to: string) => {
    if (to.includes('?')) return location.pathname + location.search === to
    return location.pathname === to || (to === '/dashboard' && location.pathname === '/')
  }

  return (
    <aside className="w-64 border-r bg-card/40 backdrop-blur-sm flex flex-col" data-shell="sidebar">
      <div className="h-14 px-4 border-b flex items-center justify-between font-semibold">
        <span>Lex Nova Guild</span>
        <span className="text-[10px] text-muted-foreground" title="Build timestamp">{BUILD_STAMP}</span>
      </div>
      <nav className="flex-1 p-3 space-y-4">
        <div className="space-y-1">
          {primary.map((item) => (
            <Link key={item.to} to={item.to} className={[ 'block px-3 py-2 rounded text-sm', isActive(item.to) ? 'bg-primary/10 text-primary' : 'hover:bg-muted', ].join(' ')}>
              {item.label}
            </Link>
          ))}
        </div>
        <div>
          <div className="px-3 pb-1 text-xs uppercase tracking-wide text-muted-foreground">Dashboard</div>
          <div className="space-y-1">
            {scopes.map((s) => (
              <Link key={s.to} to={s.to} className={[ 'block px-6 py-1.5 rounded text-sm', isActive(s.to) ? 'bg-primary/10 text-primary' : 'hover:bg-muted', ].join(' ')}>
                {s.label}
              </Link>
            ))}
          </div>
        </div>
      </nav>
    </aside>
  )
}

function TopAppBar() {
  return (
    <header className="h-14 border-b bg-card/60 backdrop-blur-sm flex items-center justify-between px-4" data-shell="topbar">
      <div className="flex items-center gap-3 w-full">
        <div className="flex md:hidden font-semibold">Lex Nova Guild</div>
        <div className="flex-1 max-w-md">
          <input aria-label="Search" placeholder="Search" className="w-full px-3 py-2 rounded border bg-background" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Link to="/notifications" className="px-3 py-1.5 text-sm rounded hover:bg-muted">Notifications</Link>
        <Link to="/profile" className="px-3 py-1.5 text-sm rounded hover:bg-muted">Account</Link>
      </div>
    </header>
  )
}
