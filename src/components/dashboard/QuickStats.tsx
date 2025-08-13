import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Users, Clock } from "lucide-react";
import { Job, Proposal } from "@/integrations/supabase/types";

interface QuickStatsProps {
  jobs: Job[];
  proposals: Proposal[];
}

const QuickStats = ({ jobs, proposals }: QuickStatsProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Stats</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <FileText className="h-4 w-4 mr-2 text-muted-foreground" />
            <span className="text-sm">Active Jobs</span>
          </div>
          <span className="font-medium">{jobs.filter(j => j.job_status === 'posted').length}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Users className="h-4 w-4 mr-2 text-muted-foreground" />
            <span className="text-sm">Pending Proposals</span>
          </div>
          <span className="font-medium">{proposals.filter(p => p.proposal_status === 'submitted').length}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
            <span className="text-sm">Completed Jobs</span>
          </div>
          <span className="font-medium">{jobs.filter(j => j.job_status === 'completed').length}</span>
        </div>
      </CardContent>
    </Card>
  );
};

export default QuickStats;
