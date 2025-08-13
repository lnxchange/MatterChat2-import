import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Job } from "@/integrations/supabase/types";

interface RecentOpportunitiesProps {
  jobs: Job[];
}

const RecentOpportunities = ({ jobs }: RecentOpportunitiesProps) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Recent Opportunities</CardTitle>
          <Link to="/jobs">
            <Button variant="ghost" size="sm">Browse All</Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {jobs.slice(0, 4).map((job) => (
            <div key={job.id} className="p-3 border rounded-lg hover:bg-accent/50 transition-colors">
              <h5 className="font-medium text-sm mb-1">{job.job_title}</h5>
              <p className="text-xs text-muted-foreground mb-2">{job.practice_area_required}</p>
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs">
                  {job.urgency_level}
                </Badge>
                {job.budget_range_min && (
                  <span className="text-xs text-primary font-medium">
                    ${job.budget_range_min?.toLocaleString()}+
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default RecentOpportunities;
