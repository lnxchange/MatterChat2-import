import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DollarSign, MessageCircle, Clock } from "lucide-react";
import { DashboardQueries, ActiveNegotiation } from "@/lib/api/queries/job/dashboardQueries";
import { useToast } from "@/hooks/use-toast";

export const ActiveNegotiationsSection = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [negotiations, setNegotiations] = useState<ActiveNegotiation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadActiveNegotiations();
    }
  }, [user]);

  const loadActiveNegotiations = async () => {
    try {
      setLoading(true);
      const data = await DashboardQueries.getActiveNegotiations(user!.id, 5);
      setNegotiations(data);
    } catch (error) {
      console.error('Error loading active negotiations:', error);
      toast({
        title: "Error",
        description: "Failed to load active negotiations.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusInfo = (negotiation: ActiveNegotiation) => {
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
      <div className="text-center py-6">
        <p className="text-muted-foreground">Loading active negotiations...</p>
      </div>
    );
  }

  if (negotiations.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-6">
          <MessageCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">No active negotiations at the moment.</p>
          <p className="text-sm text-muted-foreground mt-2">
            When you respond to job opportunities, active negotiations will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4">
        {negotiations.map((negotiation) => {
          const statusInfo = getStatusInfo(negotiation);
          
          return (
            <Card 
              key={negotiation.id} 
              className="cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-orange-500"
              onClick={() => navigate(`/job-negotiation/${negotiation.job_id}`)}
            >
              <CardContent className="pt-4">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <h3 className="font-medium text-base mb-1">{negotiation.job.job_title}</h3>
                    <p className="text-sm text-muted-foreground">
                      Practice Area: {negotiation.job.practice_area_required}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 items-end">
                    <Badge variant={statusInfo.variant} className="text-xs">
                      {statusInfo.status}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      Round {negotiation.negotiation_round}
                    </Badge>
                    <Badge variant={negotiation.job.urgency_level === 'urgent' ? 'destructive' : 'secondary'} className="text-xs">
                      {negotiation.job.urgency_level}
                    </Badge>
                  </div>
                </div>
                
                <p className="text-sm text-muted-foreground mb-3">
                  {negotiation.job.job_description.length > 120 
                    ? `${negotiation.job.job_description.substring(0, 120)}...`
                    : negotiation.job.job_description}
                </p>
                
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-4 w-4" />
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
                        <Clock className="h-4 w-4" />
                        <span>Due: {new Date(negotiation.job.timeline_deadline).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                  <span className="text-muted-foreground">
                    Updated: {new Date(negotiation.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {negotiations.length > 0 && (
        <Button 
          variant="outline" 
          className="w-full" 
          onClick={() => navigate('/jobs?filter=negotiations')}
        >
          View All Active Negotiations
        </Button>
      )}
    </div>
  );
};