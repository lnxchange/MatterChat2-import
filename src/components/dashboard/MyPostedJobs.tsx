import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";
import { getUrgencyColor } from "@/lib/utils";
import { Job } from "@/integrations/supabase/types";

interface MyPostedJobsProps {
  jobs: Job[];
}

const MyPostedJobs = ({ jobs }: MyPostedJobsProps) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center">
            <FileText className="h-5 w-5 mr-2" />
            My Posted Jobs
          </CardTitle>
          <Link to="/jobs?filter=my-jobs">
            <Button variant="ghost" size="sm">View All</Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {jobs.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            You haven't posted any jobs yet.
          </p>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <h4 className="font-medium">{job.job_title}</h4>
                  <p className="text-sm text-muted-foreground">{job.practice_area_required}</p>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant={getUrgencyColor(job.urgency_level)}>
                    {job.urgency_level}
                  </Badge>
                  <Badge variant="outline">{job.job_status}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MyPostedJobs;
