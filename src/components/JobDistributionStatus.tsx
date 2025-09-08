import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Eye, MessageSquare, Clock, CheckCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface JobDistribution {
  id: string;
  member_id: string;
  sent_at: string;
  viewed_at: string | null;
  responded_at: string | null;
  profiles: {
    first_name: string;
    last_name: string;
    email: string;
    profile_picture: string;
    practice_name: string;
  };
}

interface JobDistributionStatusProps {
  jobId: string;
}

const JobDistributionStatus = ({ jobId }: JobDistributionStatusProps) => {
  const [distributions, setDistributions] = useState<JobDistribution[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDistributions = useCallback(async () => {
    try {
      // 1) Fetch distributions for the job
      const { data: dists, error } = await supabase
        .from('job_distributions')
        .select('*')
        .eq('job_id', jobId)
        .order('sent_at', { ascending: false });

      if (error) throw error;

      const distributionsRaw = dists || [];

      // 2) Collect member profile IDs and fetch their profiles separately (no FK join required)
      const memberIds = Array.from(
        new Set(distributionsRaw.map((d) => d.member_id).filter(Boolean))
      );

      type Profile = {
        id: string;
        first_name: string;
        last_name: string;
        email: string;
        profile_picture: string;
        practice_name: string;
      };

      const profilesMap: Record<string, Profile> = {};
      if (memberIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, email, profile_picture, practice_name')
          .in('id', memberIds);

        (profilesData || []).forEach((p: Profile) => {
          profilesMap[p.id] = p;
        });
      }

      // 3) Merge profiles into distributions to satisfy the component typing
      const merged: JobDistribution[] = distributionsRaw.map((d) => {
        const p = profilesMap[d.member_id] || {
          first_name: '',
          last_name: '',
          email: '',
          profile_picture: '',
          practice_name: ''
        };
        return {
          id: d.id,
          member_id: d.member_id,
          sent_at: d.sent_at,
          viewed_at: d.viewed_at,
          responded_at: d.responded_at,
          profiles: {
            first_name: p.first_name,
            last_name: p.last_name,
            email: p.email,
            profile_picture: p.profile_picture,
            practice_name: p.practice_name
          }
        };
      });

      setDistributions(merged);
    } catch (error) {
      console.error('Error fetching job distributions:', error);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    if (jobId) {
      fetchDistributions();
    }
  }, [jobId, fetchDistributions]);

  const getStatusInfo = (distribution: JobDistribution) => {
    if (distribution.responded_at) {
      return {
        status: 'responded',
        icon: MessageSquare,
        color: 'bg-green-500',
        text: `Responded ${formatDistanceToNow(new Date(distribution.responded_at))} ago`
      };
    }
    if (distribution.viewed_at) {
      return {
        status: 'viewed',
        icon: Eye,
        color: 'bg-blue-500',
        text: `Viewed ${formatDistanceToNow(new Date(distribution.viewed_at))} ago`
      };
    }
    return {
      status: 'sent',
      icon: Clock,
      color: 'bg-yellow-500',
      text: `Sent ${formatDistanceToNow(new Date(distribution.sent_at))} ago`
    };
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'responded':
        return 'default';
      case 'viewed':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  if (loading) {
    return <div className="p-4 text-center">Loading distribution status...</div>;
  }

  if (distributions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Distribution Status</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-4">
            This job was posted to the general jobs board.
          </p>
        </CardContent>
      </Card>
    );
  }

  const respondedCount = distributions.filter(d => d.responded_at).length;
  const viewedCount = distributions.filter(d => d.viewed_at && !d.responded_at).length;
  const sentCount = distributions.filter(d => !d.viewed_at && !d.responded_at).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Distribution Status
          <div className="flex gap-2">
            <Badge variant="default" className="text-xs">
              {respondedCount} responded
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {viewedCount} viewed
            </Badge>
            <Badge variant="outline" className="text-xs">
              {sentCount} pending
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {distributions.map((distribution) => {
            const statusInfo = getStatusInfo(distribution);
            const StatusIcon = statusInfo.icon;
            
            return (
              <div key={distribution.id} className="flex items-center gap-3 p-3 border rounded-lg">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={distribution.profiles.profile_picture} />
                  <AvatarFallback>
                    {distribution.profiles.first_name?.[0]}
                    {distribution.profiles.last_name?.[0]}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium">
                      {distribution.profiles.first_name} {distribution.profiles.last_name}
                    </h4>
                    <Badge variant={getStatusBadgeVariant(statusInfo.status)}>
                      {statusInfo.status}
                    </Badge>
                  </div>
                  
                  <p className="text-sm text-muted-foreground">
                    {distribution.profiles.email}
                  </p>
                  
                  {distribution.profiles.practice_name && (
                    <p className="text-sm font-medium">
                      {distribution.profiles.practice_name}
                    </p>
                  )}
                  
                  <div className="flex items-center gap-1 mt-1">
                    <div className={`w-2 h-2 rounded-full ${statusInfo.color}`} />
                    <StatusIcon className="h-3 w-3 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      {statusInfo.text}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default JobDistributionStatus;