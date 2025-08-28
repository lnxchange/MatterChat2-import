import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, DollarSign, Clock, ChevronRight } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getDisplayName, getProfileInitials } from '@/utils/displayHelpers'
import { formatDistanceToNow } from 'date-fns'

interface InvitationRowProps {
  invitation: any
  onView: (invitation: any) => void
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
      className="flex items-center gap-4 p-4 border-b hover:bg-muted/50 cursor-pointer transition-colors"
      onClick={handleRowClick}
    >
      {/* Poster Avatar & Identity */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <Avatar className="h-10 w-10 flex-shrink-0">
          <AvatarImage src={invitation.poster_profile?.avatar_url} />
          <AvatarFallback className="text-xs">
            {getProfileInitials(invitation.poster_profile)}
          </AvatarFallback>
        </Avatar>
        
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-medium text-sm truncate">
              {invitation.job?.job_title || 'Untitled Job'}
            </h3>
            {getStatusBadge()}
            {isUrgent() && (
              <Badge variant="destructive" className="text-xs">Urgent</Badge>
            )}
          </div>
          
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span className="truncate">
              {getDisplayName(invitation.poster_profile)}
            </span>
            {invitation.job?.practice_area_required && (
              <>
                <span>•</span>
                <span className="truncate">{invitation.job.practice_area_required}</span>
              </>
            )}
          </div>
        </div>
      </div>
      
      {/* Payment & Timeline */}
      <div className="flex items-center gap-6 text-sm">
        <div className="flex items-center gap-1 text-muted-foreground min-w-0">
          <DollarSign className="h-3 w-3 flex-shrink-0" />
          <span className="truncate">{getPaymentDisplay()}</span>
        </div>
        
        {getDeadlineDisplay() && (
          <div className="flex items-center gap-1 text-muted-foreground min-w-0">
            <Clock className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{getDeadlineDisplay()}</span>
          </div>
        )}
        
        <div className="flex items-center gap-1 text-muted-foreground min-w-0">
          <Calendar className="h-3 w-3 flex-shrink-0" />
          <span className="truncate">
            {formatDistanceToNow(new Date(invitation.sent_at), { addSuffix: true })}
          </span>
        </div>
      </div>
      
      {/* Action */}
      <Button
        variant="ghost"
        size="sm"
        className="flex-shrink-0 ml-2"
        onClick={(e) => {
          e.stopPropagation()
          handleRowClick()
        }}
      >
        View
        <ChevronRight className="h-4 w-4 ml-1" />
      </Button>
    </div>
  )
}