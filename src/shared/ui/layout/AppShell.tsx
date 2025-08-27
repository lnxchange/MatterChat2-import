import React, { useMemo } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { 
  Home, 
  LayoutDashboard, 
  Briefcase, 
  Users, 
  Settings, 
  CreditCard, 
  Bell,
  ChevronDown,
  ChevronRight
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'

const BUILD_STAMP = "2025.01.28.1"

const baseNavItems = [
  { title: "Home", url: "/", icon: Home },
  { title: "Jobs Board", url: "/jobs", icon: Briefcase },
  { title: "Member Directory", url: "/members", icon: Users },
  { title: "Account Settings", url: "/account-settings", icon: Settings },
  { title: "Payments", url: "/payments", icon: CreditCard },
  { title: "Notifications", url: "/notifications", icon: Bell },
]

const dashboardItems = [
  { title: "Engagements", url: "/dashboard-enterprise?scope=engagements" },
  { title: "Proposals", url: "/dashboard-enterprise?scope=proposals" },
  { title: "Matters", url: "/dashboard-enterprise?scope=matters" },
  { title: "Finance", url: "/dashboard-enterprise?scope=finance" },
]

function AppSidebar() {
  const { user } = useAuth()
  const location = useLocation()
  const currentPath = location.pathname
  const searchParams = new URLSearchParams(location.search)
  const currentScope = searchParams.get('scope')
  
  const isDashboardActive = currentPath === '/dashboard-enterprise'
  const isDashboardGroupExpanded = isDashboardActive

  const mainNavItems = useMemo(() => {
    return baseNavItems.filter(item => {
      // Hide Home for signed-in users
      if (item.title === "Home" && user) return false
      return true
    })
  }, [user])

  const getNavClassName = (isActive: boolean) =>
    isActive ? "bg-accent text-accent-foreground font-medium" : "hover:bg-accent/50"

  return (
    <Sidebar className="w-64" data-shell="sidebar">
      <div className="flex items-center justify-center p-4 border-b h-14">
        <img 
          src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png" 
          alt="Guild Logo" 
          className="h-8"
        />
        <span className="text-xs text-muted-foreground ml-2">{BUILD_STAMP}</span>
      </div>
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <Collapsible defaultOpen={isDashboardGroupExpanded}>
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton className={getNavClassName(isDashboardActive)}>
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Dashboard</span>
                    <ChevronRight className="ml-auto h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {dashboardItems.map((item) => {
                      const scope = new URLSearchParams(item.url.split('?')[1] || '').get('scope')
                      const isActive = isDashboardActive && currentScope === scope
                      
                      return (
                        <SidebarMenuSubItem key={item.title}>
                          <SidebarMenuSubButton asChild>
                            <NavLink 
                              to={item.url}
                              className={getNavClassName(isActive)}
                            >
                              <span>{item.title}</span>
                            </NavLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      )
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarMenu>
            {mainNavItems.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild>
                  <NavLink 
                    to={item.url} 
                    className={({ isActive }) => getNavClassName(isActive)}
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}

interface AppShellProps {
  children: React.ReactNode
}

export function AppShell({ children }: AppShellProps) {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full" data-shell="enterprise">
        <AppSidebar />
        <div className="flex-1 flex flex-col">
          <header className="h-14 flex items-center border-b px-3" data-shell="topbar">
            <SidebarTrigger />
          </header>
          <main className="flex-1 overflow-hidden">
            <div className="h-full overflow-auto">
              {children}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}
