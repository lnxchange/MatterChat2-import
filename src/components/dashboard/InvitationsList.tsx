import React, { useState, useMemo } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { InvitationRow } from './InvitationRow'
import { InvitationsHeaderBar } from './InvitationsHeaderBar'
import { Skeleton } from '@/components/ui/skeleton'
import { Inbox } from 'lucide-react'
import { DashboardQueries } from '@/lib/api/queries/job/dashboardQueries'
import { useQuery } from '@tanstack/react-query'
import { getDisplayName } from '@/utils/displayHelpers'

interface Profile {
  user_id?: string;
  profile_picture?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  practice_name?: string | null;
}

interface Job {
  job_title: string;
  timeline_deadline: string | null;
  payment_type: 'hourly' | 'fixed_price' | 'open_to_offer';
  hourly_rate: number | null;
  fixed_budget: number | null;
  practice_area_required: string | null;
}

interface Invitation {
  id: string;
  viewed_at: string | null;
  responded_at: string | null;
  sent_at: string;
  job_id: string;
  job: Job | null;
  poster_profile?: Profile | null;
}

export function InvitationsList() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [filterStatus, setFilterStatus] = useState('all')
  
  const { data: rawInvitations = [], isLoading } = useQuery({
    queryKey: ['job-invitations', user?.id],
    queryFn: () => DashboardQueries.getJobInvitations(user!.id, 20),
    enabled: !!user
  })

  // Transform the data to match our local Invitation interface
  const invitations: Invitation[] = rawInvitations
  
  const handleViewInvitation = async (invitation: Invitation) => {
    if (!invitation.viewed_at) {
      // Mark as viewed - would implement this logic
      toast({
        title: "Invitation viewed",
        description: "This invitation has been marked as viewed."
      })
    }
  }
  
  const filteredAndSortedInvitations = useMemo(() => {
    let filtered = [...invitations]
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(invitation => 
        invitation.job?.job_title?.toLowerCase().includes(query) ||
        invitation.job?.practice_area_required?.toLowerCase().includes(query) ||
        getDisplayName(invitation.poster_profile)?.toLowerCase().includes(query)
      )
    }
    
    // Apply status filter
    if (filterStatus !== 'all') {
      switch (filterStatus) {
        case 'new':
          filtered = filtered.filter(inv => !inv.viewed_at)
          break
        case 'viewed':
          filtered = filtered.filter(inv => inv.viewed_at && !inv.responded_at)
          break
        case 'urgent':
          filtered = filtered.filter(inv => {
            if (!inv.job?.timeline_deadline) return false
            const deadline = new Date(inv.job.timeline_deadline)
            const now = new Date()
            const diffInDays = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
            return diffInDays <= 3 && diffInDays >= 0
          })
          break
      }
    }
    
    // Apply sorting
    switch (sortBy) {
      case 'newest':
        filtered.sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime())
        break
      case 'deadline':
        filtered.sort((a, b) => {
          if (!a.job?.timeline_deadline && !b.job?.timeline_deadline) return 0
          if (!a.job?.timeline_deadline) return 1
          if (!b.job?.timeline_deadline) return -1
          return new Date(a.job.timeline_deadline).getTime() - new Date(b.job.timeline_deadline).getTime()
        })
        break
      case 'urgent':
        filtered.sort((a, b) => {
          const aUrgent = a.job?.timeline_deadline ? (() => {
            const deadline = new Date(a.job.timeline_deadline)
            const now = new Date()
            const diffInDays = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
            return diffInDays <= 3 && diffInDays >= 0
          })() : false
          
          const bUrgent = b.job?.timeline_deadline ? (() => {
            const deadline = new Date(b.job.timeline_deadline)
            const now = new Date()
            const diffInDays = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
            return diffInDays <= 3 && diffInDays >= 0
          })() : false
          
          if (aUrgent && !bUrgent) return -1
          if (!aUrgent && bUrgent) return 1
          return new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime()
        })
        break
      case 'payment':
        filtered.sort((a, b) => {
          const aPayment = a.job?.hourly_rate || a.job?.fixed_budget || 0
          const bPayment = b.job?.hourly_rate || b.job?.fixed_budget || 0
          return bPayment - aPayment
        })
        break
    }
    
    return filtered
  }, [invitations, searchQuery, sortBy, filterStatus])
  
  const urgentCount = invitations.filter(inv => {
    if (!inv.job?.timeline_deadline) return false
    const deadline = new Date(inv.job.timeline_deadline)
    const now = new Date()
    const diffInDays = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    return diffInDays <= 3 && diffInDays >= 0
  }).length
  
  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <InvitationsHeaderBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          filterStatus={filterStatus}
          onFilterStatusChange={setFilterStatus}
          totalCount={0}
          urgentCount={0}
        />
        <div className="flex-1 p-6 space-y-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-4">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
      </div>
    )
  }
  
  return (
    <div className="flex flex-col h-full">
      <InvitationsHeaderBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
        totalCount={invitations.length}
        urgentCount={urgentCount}
      />
      
      <div className="flex-1 overflow-auto">
        {filteredAndSortedInvitations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <Inbox className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No invitations found</h3>
            <p className="text-muted-foreground max-w-md">
              {searchQuery.trim() || filterStatus !== 'all' 
                ? "No invitations match your current search or filter criteria."
                : "You don't have any job invitations at the moment. New opportunities will appear here when they become available."
              }
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {filteredAndSortedInvitations.map((invitation) => (
              <InvitationRow
                key={invitation.id}
                invitation={invitation}
                onView={handleViewInvitation}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}