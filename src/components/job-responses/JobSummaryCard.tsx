import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface JobSummaryCardProps {
  job: any;
  responseCount: number;
}

const JobSummaryCard = ({ job, responseCount }: JobSummaryCardProps) => {
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>{job.job_title}</CardTitle>
        <CardDescription>
          {responseCount} response{responseCount !== 1 ? 's' : ''} received
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4">
          <Badge variant="secondary">{job.practice_area_required}</Badge>
          <Badge 
            variant={job.urgency_level === 'urgent' ? 'destructive' : 
                     job.urgency_level === 'high' ? 'default' : 'secondary'}
          >
            {job.urgency_level} priority
          </Badge>
          {job.budget_range_min && job.budget_range_max && (
            <span className="text-sm text-muted-foreground">
              Budget: ${job.budget_range_min?.toLocaleString()} - ${job.budget_range_max?.toLocaleString()}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default JobSummaryCard;