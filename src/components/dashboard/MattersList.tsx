import React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, FileText, DollarSign, ArrowRight, Briefcase } from "lucide-react";

interface Matter {
  id: string;
  job_id: string;
  status: string;
  start_date: string;
  jobs: {
    id: string;
    job_title: string;
    job_description: string;
    payment_type?: string;
    hourly_rate?: number;
    fixed_budget?: number;
  };
}

interface MattersListProps {
  matters: Matter[];
  loading: boolean;
}

export function MattersList({ matters, loading }: MattersListProps) {
  const navigate = useNavigate();

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'active':
        return 'default';
      case 'completed':
        return 'secondary';
      case 'on_hold':
        return 'outline';
      default:
        return 'secondary';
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

  if (matters.length === 0) {
    return (
      <div className="text-center py-12">
        <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <p className="text-muted-foreground mb-2">No matters found</p>
        <p className="text-sm text-muted-foreground mb-4">
          When you accept job responses, matters will be created and appear here.
        </p>
        <Button variant="outline" onClick={() => navigate('/jobs')}>
          Browse Jobs
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {matters.map((matter) => (
        <div 
          key={matter.id}
          className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium text-sm text-foreground break-words">
                    {matter.jobs.job_title}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={getStatusVariant(matter.status)} className="text-xs">
                      {matter.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>
              </div>
              
              <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                {matter.jobs.job_description}
              </p>
              
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>Started: {new Date(matter.start_date).toLocaleDateString()}</span>
                </div>
                
                {matter.jobs.payment_type && (
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3" />
                    <span>
                      {matter.jobs.payment_type === 'hourly' && matter.jobs.hourly_rate 
                        ? `$${matter.jobs.hourly_rate}/hr`
                        : matter.jobs.payment_type === 'fixed_price' && matter.jobs.fixed_budget 
                        ? `$${matter.jobs.fixed_budget.toLocaleString()}`
                        : 'Open rate'}
                    </span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex flex-col gap-2 items-end">
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  onClick={() => navigate(`/matters/${matter.id}`)}
                >
                  View Matter
                  <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
              
              <Button 
                size="sm" 
                variant="outline"
                onClick={() => navigate(`/matters/${matter.id}?tab=documents`)}
              >
                <FileText className="h-3 w-3 mr-1" />
                Documents
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}