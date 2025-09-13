import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MapPin, Clock, DollarSign, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Job } from "@/types/domains";

interface Poster {
  profile_picture: string;
  first_name: string;
  last_name: string;
  practice_name: string | null;
}

interface JobWithPoster extends Job {
  poster: Poster | null;
}

interface JobRowProps {
  job: JobWithPoster;
  onClick: () => void;
}

export const JobRow = React.memo(function JobRow({ job, onClick }: JobRowProps) {
  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'urgent': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const getConfidentialityColor = (level: string) => {
    switch (level) {
      case 'strict': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const formatPaymentInfo = (job: Job) => {
    if (job.payment_type === 'hourly' && job.hourly_rate) {
      return `$${job.hourly_rate.toLocaleString()}/hour`;
    }
    if (job.payment_type === 'fixed_price' && job.fixed_budget) {
      return `$${job.fixed_budget.toLocaleString()}`;
    }
    if (job.payment_type === 'open_to_offer') {
      return 'Open to offers';
    }
    return null;
  };

  return (
    <article 
      className="group p-6 border-b border-border hover:bg-muted/30 transition-colors cursor-pointer"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {/* Header: Title */}
      <div className="mb-3">
        <h2 className="text-xl font-semibold text-foreground mb-2 group-hover:text-primary transition-colors text-left">
          {job.job_title}
        </h2>
        
        {/* Poster Information and Actions Row */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            {/* Poster Information */}
          {job.poster && (
              <div className="flex items-center gap-2">
                <Avatar className="h-5 w-5">
                <AvatarImage src={job.poster.profile_picture} />
                  <AvatarFallback className="text-xs">
                  {job.poster.first_name?.[0]}{job.poster.last_name?.[0]}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm text-muted-foreground">
                {job.poster.first_name} {job.poster.last_name}
                {job.poster.practice_name && ` • ${job.poster.practice_name}`}
                </span>
                <Link 
                  to={`/members/${job.posted_by}`} 
                  className="text-xs text-primary hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  View profile
                </Link>
              </div>
            )}
          </div>
          
          {/* Priority Badges and Action */}
          <div className="flex items-start gap-2 shrink-0">
            <Badge variant={getUrgencyColor(job.urgency_level)} className="text-xs">
              {job.urgency_level}
            </Badge>
            <Badge variant={getConfidentialityColor(job.confidentiality_level)} className="text-xs">
              {job.confidentiality_level}
            </Badge>
            <Button 
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              className="ml-2"
            >
              View & Apply
            </Button>
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="mb-4">
        <p className="text-muted-foreground leading-relaxed text-left">
          {job.job_description.length > 180 
            ? `${job.job_description.substring(0, 180)}...` 
            : job.job_description}
        </p>
      </div>

      {/* Practice Area and Complexity Tags */}
      <div className="flex items-center gap-2 mb-4">
        <Badge variant="outline" className="text-xs">
          {job.practice_area_required}
        </Badge>
        <Badge variant="outline" className="text-xs">
          {job.matter_complexity} complexity
        </Badge>
      </div>

      {/* Footer: Meta Information */}
      <footer className="flex items-center justify-between">
        <div className="flex items-center gap-6 text-sm text-muted-foreground">
          {formatPaymentInfo(job) && (
            <div className="flex items-center gap-1">
              <DollarSign className="h-3 w-3" />
              <span>{formatPaymentInfo(job)}</span>
            </div>
          )}
          
          {job.estimated_hours && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>{job.estimated_hours}h estimated</span>
            </div>
          )}
          
          {job.location_requirements && (
            <div className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              <span>{job.location_requirements}</span>
            </div>
          )}
        </div>
        
        <div className="text-xs text-muted-foreground">
          Posted {new Date(job.posted_date).toLocaleDateString()}
        </div>
      </footer>
    </article>
  );
});