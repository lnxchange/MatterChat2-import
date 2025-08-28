import React from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DollarSign, Clock, ArrowRight, User } from "lucide-react";
import { CombinedActiveNegotiation } from "@/lib/api/queries/job/dashboardQueries";
import { ProfileImage } from "@/components/ProfileImage";
import { getDisplayName } from "@/utils/displayHelpers";

interface NegotiationsListProps {
  negotiations: CombinedActiveNegotiation[];
  loading: boolean;
}

export function NegotiationsList({ negotiations, loading }: NegotiationsListProps) {
  const navigate = useNavigate();

  const getStatusInfo = (negotiation: CombinedActiveNegotiation) => {
    switch (negotiation.status) {
      case 'submitted':
        return { status: "Awaiting Response", variant: "secondary" as const };
      case 'under_review':
        return { status: "Under Review", variant: "default" as const };
      default:
        return { status: negotiation.status, variant: "secondary" as const };
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="border rounded-lg p-4 animate-pulse">
            <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-muted rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }

  if (negotiations.length === 0) {
    return (
      <div className="text-center py-12">
        <User className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <p className="text-muted-foreground mb-2">No negotiations found</p>
        <p className="text-sm text-muted-foreground">
          Active negotiations will appear here when you respond to jobs or receive responses.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {negotiations.map((negotiation) => {
        const statusInfo = getStatusInfo(negotiation);
        
        return (
          <div 
            key={`${negotiation.actor}-${negotiation.id}`}
            className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-2">
                  {negotiation.counterparty_profile && (
                    <ProfileImage
                      src={negotiation.counterparty_profile.profile_picture}
                      alt={`${getDisplayName(negotiation.counterparty_profile)} profile picture`}
                      fallbackText={getDisplayName(negotiation.counterparty_profile)}
                      size="sm"
                      className="h-8 w-8 flex-shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium text-sm text-foreground break-words">
                      {negotiation.job.job_title}
                    </h3>
                    {negotiation.counterparty_profile && (
                      <p className="text-xs text-muted-foreground">
                        With: {getDisplayName(negotiation.counterparty_profile)}
                      </p>
                    )}
                  </div>
                </div>
                
                <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                  {negotiation.job.practice_area_required} • {negotiation.job.job_description}
                </p>
                
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3" />
                    <span>
                      {negotiation.job.payment_type === 'hourly' && negotiation.job.hourly_rate 
                        ? `$${negotiation.job.hourly_rate}/hr`
                        : negotiation.job.payment_type === 'fixed_price' && negotiation.job.fixed_budget 
                        ? `$${negotiation.job.fixed_budget.toLocaleString()}`
                        : 'Open'}
                    </span>
                  </div>
                  {negotiation.job.timeline_deadline && (
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>Due: {new Date(negotiation.job.timeline_deadline).toLocaleDateString()}</span>
                    </div>
                  )}
                  <span>Updated: {new Date(negotiation.updated_at).toLocaleDateString()}</span>
                </div>
              </div>
              
              <div className="flex flex-col gap-2 items-end">
                <div className="flex gap-2">
                  <Badge variant={negotiation.actor === 'poster' ? 'default' : 'secondary'} className="text-xs">
                    {negotiation.actor === 'poster' ? 'As Poster' : 'As Respondent'}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    Round {negotiation.negotiation_round}
                  </Badge>
                </div>
                
                <Badge 
                  variant={negotiation.actor === 'poster' ? 'destructive' : 'outline'} 
                  className="text-xs"
                >
                  {negotiation.actor === 'poster' ? 'Your turn' : 'Waiting on poster'}
                </Badge>
                
                <Badge variant={statusInfo.variant} className="text-xs">
                  {statusInfo.status}
                </Badge>
                
                <Button 
                  size="sm" 
                  onClick={() => negotiation.actor === 'poster' 
                    ? navigate(`/jobs/${negotiation.job_id}/responses`)
                    : navigate(`/jobs/${negotiation.job_id}/respond/${negotiation.id}`)
                  }
                  className="mt-1"
                >
                  View
                  <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}