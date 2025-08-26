import React from 'react'
import { Link, useLocation } from 'react-router-dom'

// Minimal enterprise app shell with a persistent left sidebar and compact top bar.
// Drop-in wrapper: <AppShell><PageContent /></AppShell>
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex bg-background text-foreground">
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
  const items = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/jobs', label: 'Jobs' },
    { to: '/members', label: 'Members' },
    { to: '/messages', label: 'Messages' },
    { to: '/documents', label: 'Documents' },
    { to: '/settings', label: 'Settings' },
  ]
  return (
    <aside className="w-64 border-r bg-card/40 backdrop-blur-sm hidden md:flex md:flex-col">
      <div className="h-14 px-4 border-b flex items-center font-semibold">Lex Nova Guild</div>
      <nav className="flex-1 p-2 space-y-1">
        {items.map((item) => {
          const active = location.pathname === item.to || (item.to === '/dashboard' && location.pathname === '/')
          return (
            <Link
              key={item.to}
              to={item.to}
              className={[
                'block px-3 py-2 rounded text-sm',
                active ? 'bg-primary/10 text-primary' : 'hover:bg-muted',
              ].join(' ')}
            >
              {item.label}
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}

function TopAppBar() {
  return (
    <header className="h-14 border-b bg-card/60 backdrop-blur-sm flex items-center justify-between px-4">
      <div className="flex items-center gap-3 w-full">
        <div className="flex md:hidden font-semibold">Lex Nova Guild</div>
        <div className="flex-1 max-w-md">
          <input
            aria-label="Search"
            placeholder="Search"
            className="w-full px-3 py-2 rounded border bg-background"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button className="px-3 py-1.5 text-sm rounded hover:bg-muted" aria-label="Notifications">Notifications</button>
        <Link to="/profile" className="px-3 py-1.5 text-sm rounded hover:bg-muted">Account</Link>
      </div>
    </header>
  )
}
