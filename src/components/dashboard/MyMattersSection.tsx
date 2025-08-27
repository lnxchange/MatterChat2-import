import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Briefcase, Calendar, FileText } from "lucide-react";
import { useUserMatters } from "@/hooks/queries/useMatters";
import { useAuth } from "@/contexts/AuthContext";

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

interface MyMattersSectionProps {
  className?: string;
}

export function MyMattersSection({ className }: MyMattersSectionProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: matters = [], isLoading } = useUserMatters(user?.id);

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

  if (isLoading) {
    return (
      <div className={className}>
        <div className="text-sm text-muted-foreground py-4">Loading matters...</div>
      </div>
    );
  }

  if (matters.length === 0) {
    return (
      <div className={className}>
        <div className="text-center py-8">
          <Briefcase className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground mb-3">No active matters</p>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => navigate('/jobs')}
          >
            Browse Jobs
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {matters.slice(0, 6).map((matter: Matter) => (
          <Card 
            key={matter.id} 
            className="hover:shadow-md transition-all duration-200 border-l-4 border-l-primary"
          >
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <CardTitle className="text-sm font-medium line-clamp-1">
                  {matter.jobs.job_title}
                </CardTitle>
                <Badge variant={getStatusVariant(matter.status)} className="text-xs">
                  {matter.status.replace('_', ' ')}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground line-clamp-2">
                {matter.jobs.job_description}
              </p>
              
              <div className="flex items-center text-xs text-muted-foreground">
                <Calendar className="h-3 w-3 mr-1" />
                Started: {new Date(matter.start_date).toLocaleDateString()}
              </div>
              
              {matter.jobs.payment_type && (
                <div className="text-xs text-muted-foreground">
                  {matter.jobs.payment_type === 'hourly' && matter.jobs.hourly_rate 
                    ? `$${matter.jobs.hourly_rate}/hr`
                    : matter.jobs.payment_type === 'fixed_price' && matter.jobs.fixed_budget 
                    ? `$${matter.jobs.fixed_budget.toLocaleString()}`
                    : 'Open rate'}
                </div>
              )}
              
              <div className="flex items-center gap-2 pt-2">
                <Button 
                  size="sm" 
                  onClick={() => navigate(`/matters/${matter.id}`)}
                  className="flex-1"
                >
                  View Matter
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => navigate(`/matters/${matter.id}?tab=documents`)}
                >
                  <FileText className="h-3 w-3 mr-1" />
                  Documents
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      
      {matters.length > 6 && (
        <div className="text-center mt-4">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => navigate('/matters')}
          >
            View All Matters ({matters.length})
          </Button>
        </div>
      )}
    </div>
  );
}