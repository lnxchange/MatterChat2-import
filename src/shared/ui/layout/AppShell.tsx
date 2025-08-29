import React from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BUILD_STAMP } from '@/shared/lib/buildInfo'
import { Button } from '@/components/ui/button'
import { 
  Bell, 
  User, 
  PanelLeftOpen, 
  PanelLeftClose,
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  Mail,
  FileText,
  Gavel,
  DollarSign,
  Plus,
  MessageCircle,
  UserCircle,
  Settings
} from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/AuthContext'
import DashboardSearch from '@/components/dashboard/DashboardSearch'
import { DashboardSearchResult } from '@/types/dashboard-search.types'

// Enterprise app shell with persistent left sidebar and compact top bar.
// Includes: fixed sidebar (does not scroll off), hide/show toggle, logo header,
// primary and contextual actions, and data markers for verification.
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = React.useState<boolean>(() => localStorage.getItem('sidebarCollapsed') === '1')
  React.useEffect(() => {
    localStorage.setItem('sidebarCollapsed', collapsed ? '1' : '0')
  }, [collapsed])

  const pad = collapsed ? 'pl-16' : 'pl-64'

  return (
    <div className={["min-h-screen flex bg-background text-foreground", pad].join(' ')} data-shell="enterprise">
      <SidebarNav collapsed={collapsed} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopAppBar collapsed={collapsed} onToggle={() => setCollapsed(v => !v)} />
        <main className="pt-20 p-6 max-w-7xl w-full mx-auto overflow-x-auto">{children}</main>
      </div>
    </div>
  )
}

function SidebarNav({ collapsed }: { collapsed: boolean }) {
  const location = useLocation()

  // Primary sections (brief-aligned)
  const primary = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/jobs', label: 'Jobs Board', icon: BriefcaseBusiness },
    { to: '/members', label: 'Member Directory', icon: Users },
    // { to: '/payments', label: 'Payments' }, // Commented out - replaced with Invitations
    { to: '/dashboard-invitations', label: 'Invitations', icon: Mail },
  ]

  // Dashboard scopes
  const scopes = [
    { to: '/dashboard-enterprise?scope=engagements', label: 'My Job Postings', icon: FileText },
    { to: '/dashboard-enterprise?scope=proposals', label: 'Negotiations', icon: Gavel },
    { to: '/dashboard-enterprise?scope=matters', label: 'Matters', icon: BriefcaseBusiness },
    { to: '/dashboard-enterprise?scope=finance', label: 'Finance', icon: DollarSign },
  ]

  const isActive = (to: string) => {
    if (to.includes('?')) return location.pathname + location.search === to
    return location.pathname === to || (to === '/dashboard' && location.pathname === '/')
  }

  const asideWidth = collapsed ? 'w-16' : 'w-64'

  return (
    <aside
      className={[
        'fixed inset-y-0 left-0 border-r bg-card/40 backdrop-blur-sm z-40 flex flex-col',
        asideWidth,
      ].join(' ')}
      data-shell="sidebar"
    >
      {/* Header with LexNova logo and build stamp */}
      <div className="h-14 px-3 border-b flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-2 overflow-hidden">
          <img
            src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png"
            alt="Lex Nova Guild"
            className={collapsed ? 'h-7 w-7 object-contain' : 'h-7 object-contain'}
          />
          {!collapsed && <span className="text-xs text-muted-foreground truncate">{BUILD_STAMP}</span>}
        </Link>
      </div>

      {/* Primary nav */}
      <nav className="flex-1 p-2 space-y-3 overflow-y-auto">
        <div className="space-y-1">
          {primary.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={[
                'flex items-center gap-3 rounded text-sm',
                collapsed ? 'px-2 py-2 justify-center' : 'px-3 py-2',
                isActive(item.to) ? 'bg-primary/10 text-primary' : 'hover:bg-muted',
              ].join(' ')}
              title={collapsed ? item.label : undefined}
            >
              <item.icon className="h-4 w-4 flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
              {collapsed && <span className="sr-only">{item.label}</span>}
            </Link>
          ))}
        </div>

        {/* Dashboard group */}
        <div>
          {!collapsed && (
            <div className="px-3 pb-1 text-xs uppercase tracking-wide text-muted-foreground">Dashboard</div>
          )}
          <div className="space-y-1">
            {scopes.map((s) => (
              <Link
                key={s.to}
                to={s.to}
                className={[
                  'flex items-center gap-3 rounded text-sm',
                  collapsed ? 'px-2 py-1.5 justify-center' : 'px-6 py-1.5',
                  isActive(s.to) ? 'bg-primary/10 text-primary' : 'hover:bg-muted',
                ].join(' ')}
                title={collapsed ? s.label : undefined}
              >
                <s.icon className="h-4 w-4 flex-shrink-0" />
                {!collapsed && <span>{s.label}</span>}
                {collapsed && <span className="sr-only">{s.label}</span>}
              </Link>
            ))}
          </div>
        </div>

        {/* Contextual actions: Post job, Messages, My Profile */}
        <div className="pt-2 border-t">
          <div className="flex flex-col gap-2">
            <Button asChild size={collapsed ? 'sm' : 'default'}>
              <Link to="/post-job" className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                {!collapsed && <span>Post job</span>}
              </Link>
            </Button>
            <Button asChild variant="secondary" size={collapsed ? 'sm' : 'default'}>
              <Link to="/messages" className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4" />
                {!collapsed && <span>Messages</span>}
              </Link>
            </Button>
            <Button asChild variant="secondary" size={collapsed ? 'sm' : 'default'}>
              <Link to="/profile" className="flex items-center gap-2">
                <UserCircle className="h-4 w-4" />
                {!collapsed && <span>My profile</span>}
              </Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Footer: Account settings at bottom */}
      <div className="p-3 border-t mt-auto">
        <Link
          to="/account-settings"
          className={[
            'flex items-center gap-3 rounded text-sm hover:bg-muted',
            collapsed ? 'px-2 py-2 justify-center' : 'px-3 py-2',
          ].join(' ')}
          title={collapsed ? 'Account Settings' : undefined}
        >
          <Settings className="h-4 w-4 flex-shrink-0" />
          {!collapsed && <span>Account Settings</span>}
          {collapsed && <span className="sr-only">Account Settings</span>}
        </Link>
      </div>
    </aside>
  )
}

function TopAppBar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { signOut, user } = useAuth()
  const navigate = useNavigate()
  const leftOffset = collapsed ? 'left-16' : 'left-64'

  const handleSearchResultSelect = (result: DashboardSearchResult) => {
    navigate(result.navigateTo)
  }

  return (
    <header className={`fixed top-0 right-0 h-14 border-b bg-card/60 backdrop-blur-sm flex items-center justify-between px-4 z-30 ${leftOffset}`} data-shell="topbar">
      <div className="flex items-center gap-3 w-full">
        <button
          onClick={onToggle}
          className="p-2 rounded hover:bg-muted"
          aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'}
          title={collapsed ? 'Show sidebar' : 'Hide sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <div className="flex-1 max-w-md">
          <DashboardSearch onResultSelect={handleSearchResultSelect} />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Link to="/messages" className="p-2 rounded hover:bg-muted" aria-label="Notifications">
          <Bell className="h-4 w-4" />
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="p-1.5 rounded-full hover:bg-muted" aria-label="Account">
              <User className="h-5 w-5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{user?.email || 'Account'}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/profile')}>My profile</DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/account-settings')}>Account settings</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut()}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
