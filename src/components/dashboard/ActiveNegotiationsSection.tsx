import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DollarSign, MessageCircle, Clock, ArrowRight } from "lucide-react";
import { DashboardQueries, CombinedActiveNegotiation } from "@/lib/api/queries/job/dashboardQueries";
import { useToast } from "@/hooks/use-toast";
import { ProfileImage } from "@/components/ProfileImage";
import { getDisplayName } from "@/utils/displayHelpers";

export const ActiveNegotiationsSection = ({ refreshToken }: { refreshToken?: number }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [negotiations, setNegotiations] = useState<CombinedActiveNegotiation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadActiveNegotiations();
    }
  }, [user, refreshToken]);

  const loadActiveNegotiations = async () => {
    try {
      setLoading(true);
      const data = await DashboardQueries.getActiveNegotiationsCombined(user!.id, 20);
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
      <div className="text-center py-8">
        <p className="text-muted-foreground">Loading active negotiations...</p>
      </div>
    );
  }

  if (negotiations.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-8">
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
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {negotiations.map((negotiation) => {
          const statusInfo = getStatusInfo(negotiation);
          
          return (
            <Card 
              key={`${negotiation.actor}-${negotiation.id}`}
              className="cursor-pointer hover:shadow-md transition-all duration-200 border-l-4 border-l-orange-500"
              onClick={() => negotiation.actor === 'poster' 
                ? navigate(`/jobs/${negotiation.job_id}/responses`)
                : navigate(`/jobs/${negotiation.job_id}/respond/${negotiation.id}`)
              }
            >
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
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
                      <h3 className="font-medium text-sm line-clamp-1">{negotiation.job.job_title}</h3>
                      {negotiation.counterparty_profile && (
                        <p className="text-xs text-muted-foreground">
                          With: {getDisplayName(negotiation.counterparty_profile)}
                        </p>
                      )}
                    </div>
                    <Badge variant={negotiation.actor === 'poster' ? 'default' : 'secondary'} className="text-[10px] px-1.5 py-0.5 ml-2">
                      {negotiation.actor === 'poster' ? 'As Poster' : 'As Respondent'}
                    </Badge>
                  </div>
                    <div className="flex flex-col gap-1 items-end">
                      <Badge variant={negotiation.actor === 'poster' ? 'destructive' : 'outline'} className="text-xs px-2 py-0.5">
                        {negotiation.actor === 'poster' ? 'Your turn' : 'Waiting on poster'}
                      </Badge>
                      <Badge variant={statusInfo.variant} className="text-xs px-2 py-0.5">
                        {statusInfo.status}
                      </Badge>
                      <Badge variant="outline" className="text-xs px-2 py-0.5">
                        R{negotiation.negotiation_round}
                      </Badge>
                    </div>
                </div>
                
                <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                  {negotiation.job.practice_area_required} • {negotiation.job.job_description}
                </p>
                
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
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
                  </div>
                  <span className="text-muted-foreground">
                    {new Date(negotiation.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {negotiations.length > 12 && (
        <Button 
          variant="outline" 
          className="w-full" 
          onClick={() => navigate('/jobs?filter=negotiations')}
        >
          View All Negotiations ({negotiations.length})
        </Button>
      )}
    </div>
  );
};