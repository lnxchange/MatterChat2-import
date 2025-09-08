import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DollarSign, Clock, Mail } from "lucide-react";
import { DashboardQueries, JobInvitation } from "@/lib/api/queries/job/dashboardQueries";
import { useToast } from "@/hooks/use-toast";
import { ProfileImage } from "@/components/ProfileImage";
import { getDisplayName } from "@/utils/displayHelpers";

export const JobInvitationsSection = ({ refreshToken }: { refreshToken?: number }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [invitations, setInvitations] = useState<JobInvitation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadJobInvitations = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await DashboardQueries.getJobInvitations(user!.id, 20);
      setInvitations(data);
    } catch (error) {
      console.error('Error loading job invitations:', error);
      toast({
        title: "Error",
        description: "Failed to load job invitations.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    if (user) {
      loadJobInvitations();
    }
  }, [user, refreshToken, loadJobInvitations]);

  const getInvitationStatus = (invitation: JobInvitation) => {
    if (invitation.responded_at) return { status: "Responded", variant: "default" as const };
    if (invitation.viewed_at) return { status: "Viewed", variant: "secondary" as const };
    return { status: "New", variant: "destructive" as const };
  };

  const isUrgent = (invitation: JobInvitation) => {
    if (!invitation.job.timeline_deadline) return false;
    const deadline = new Date(invitation.job.timeline_deadline);
    const today = new Date();
    const daysUntilDeadline = Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilDeadline <= 3;
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Loading job invitations...</p>
      </div>
    );
  }

  if (invitations.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <Mail className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">No job invitations at the moment.</p>
          <p className="text-sm text-muted-foreground mt-2">
            When other users send you job opportunities, they'll appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {invitations.map((invitation) => {
          const statusInfo = getInvitationStatus(invitation);
          const urgent = isUrgent(invitation);
          
          return (
            <Card 
              key={invitation.id} 
              className={`cursor-pointer hover:shadow-md transition-all duration-200 ${
                urgent ? 'border-l-4 border-l-destructive' : 
                statusInfo.status === 'New' ? 'border-l-4 border-l-primary' : ''
              }`}
              onClick={() => navigate(`/jobs/${invitation.job_id}`)}
            >
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {invitation.poster_profile && (
                      <ProfileImage
                        src={invitation.poster_profile.profile_picture}
                        alt={`${getDisplayName(invitation.poster_profile)} profile picture`}
                        fallbackText={getDisplayName(invitation.poster_profile)}
                        size="sm"
                        className="h-8 w-8 flex-shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-sm line-clamp-1">{invitation.job.job_title}</h3>
                      {invitation.poster_profile && (
                        <p className="text-xs text-muted-foreground">
                          From: {getDisplayName(invitation.poster_profile)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 items-end ml-2">
                    <Badge variant={statusInfo.variant} className="text-xs px-2 py-0.5">
                      {statusInfo.status}
                    </Badge>
                    {urgent && (
                      <Badge variant="destructive" className="text-xs px-2 py-0.5">
                        Urgent
                      </Badge>
                    )}
                  </div>
                </div>
                
                <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                  {invitation.job.practice_area_required} • {invitation.job.job_description}
                </p>
                
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-3 w-3" />
                      <span>
                        {invitation.job.payment_type === 'hourly' && invitation.job.hourly_rate 
                          ? `$${invitation.job.hourly_rate}/hr`
                          : invitation.job.payment_type === 'fixed_price' && invitation.job.fixed_budget 
                          ? `$${invitation.job.fixed_budget.toLocaleString()}`
                          : 'Open'}
                      </span>
                    </div>
                    {invitation.job.timeline_deadline && (
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span>Due: {new Date(invitation.job.timeline_deadline).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                  <span className="text-muted-foreground">
                    {new Date(invitation.sent_at).toLocaleDateString()}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {invitations.length > 12 && (
        <Button 
          variant="outline" 
          className="w-full" 
          onClick={() => navigate('/jobs?filter=invitations')}
        >
          View All Invitations ({invitations.length})
        </Button>
      )}
    </div>
  );
};