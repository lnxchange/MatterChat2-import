import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, DollarSign, Clock, ChevronRight } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getDisplayName, getProfileInitials } from '@/utils/displayHelpers'
import { formatDistanceToNow } from 'date-fns'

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
  viewed_at: string | null;
  responded_at: string | null;
  sent_at: string;
  job_id: string;
  job: Job | null;
  poster_profile?: Profile | null;
}

interface InvitationRowProps {
  invitation: Invitation
  onView: (invitation: Invitation) => void
}

export function InvitationRow({ invitation, onView }: InvitationRowProps) {
  const navigate = useNavigate()
  
  const getStatusBadge = () => {
    if (!invitation.viewed_at) {
      return <Badge variant="default">New</Badge>
    }
    if (invitation.responded_at) {
      return <Badge variant="secondary">Responded</Badge>
    }
    return <Badge variant="outline">Viewed</Badge>
  }
  
  const isUrgent = () => {
    if (!invitation.job?.timeline_deadline) return false
    const deadline = new Date(invitation.job.timeline_deadline)
    const now = new Date()
    const diffInDays = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    return diffInDays <= 3 && diffInDays >= 0
  }
  
  const getPaymentDisplay = () => {
    const job = invitation.job
    if (!job) return 'Payment TBD'
    
    if (job.payment_type === 'hourly' && job.hourly_rate) {
      return `$${job.hourly_rate}/hr`
    }
    if (job.payment_type === 'fixed_price' && job.fixed_budget) {
      return `$${job.fixed_budget.toLocaleString()}`
    }
    return 'Open'
  }
  
  const getDeadlineDisplay = () => {
    if (!invitation.job?.timeline_deadline) return null
    const deadline = new Date(invitation.job.timeline_deadline)
    return formatDistanceToNow(deadline, { addSuffix: true })
  }
  
  const handleRowClick = () => {
    onView(invitation)
    navigate(`/jobs/${invitation.job_id}`)
  }
  
  return (
    <div 
      className="flex flex-col gap-3 p-4 border-b hover:bg-muted/50 cursor-pointer transition-colors"
      onClick={handleRowClick}
    >
      {/* Header Row: Avatar, Title, Status, Action */}
      <div className="flex items-start gap-3">
        <Avatar className="h-10 w-10 flex-shrink-0">
          <AvatarImage src={invitation.poster_profile?.profile_picture} />
          <AvatarFallback className="text-xs">
            {getProfileInitials(invitation.poster_profile)}
          </AvatarFallback>
        </Avatar>
        
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="font-medium text-sm leading-tight">
              {invitation.job?.job_title || 'Untitled Job'}
            </h3>
            <div className="flex items-center gap-1 flex-shrink-0">
              {getStatusBadge()}
              {isUrgent() && (
                <Badge variant="destructive" className="text-xs">Urgent</Badge>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span>
              {getDisplayName(invitation.poster_profile)}
            </span>
            {invitation.job?.practice_area_required && (
              <>
                <span>•</span>
                <span>{invitation.job.practice_area_required}</span>
              </>
            )}
          </div>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          className="flex-shrink-0"
          onClick={(e) => {
            e.stopPropagation()
            handleRowClick()
          }}
        >
          View
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
      
      {/* Details Row: Payment, Deadline, Date */}
      <div className="flex items-center gap-6 text-sm text-muted-foreground ml-13">
        <div className="flex items-center gap-1">
          <DollarSign className="h-3 w-3 flex-shrink-0" />
          <span>{getPaymentDisplay()}</span>
        </div>
        
        {getDeadlineDisplay() && (
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3 flex-shrink-0" />
            <span>{getDeadlineDisplay()}</span>
          </div>
        )}
        
        <div className="flex items-center gap-1">
          <Calendar className="h-3 w-3 flex-shrink-0" />
          <span>
            {formatDistanceToNow(new Date(invitation.sent_at), { addSuffix: true })}
          </span>
        </div>
      </div>
    </div>
  )
}