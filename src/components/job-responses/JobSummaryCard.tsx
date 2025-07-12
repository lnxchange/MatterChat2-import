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
        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <Badge variant="secondary">{job.practice_area_required}</Badge>
            <Badge 
              variant={job.urgency_level === 'urgent' ? 'destructive' : 
                       job.urgency_level === 'high' ? 'default' : 'secondary'}
            >
              {job.urgency_level} priority
            </Badge>
          </div>
          
          {/* Payment Information */}
          {job.payment_type && (
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">Payment:</span>
              <Badge variant="outline">
                {job.payment_type === 'hourly' ? 'Hourly Rate' : 
                 job.payment_type === 'fixed_price' ? 'Fixed Price' : 'Open to Offer'}
              </Badge>
              
              {job.payment_type === 'hourly' && job.hourly_rate_min && (
                <span className="text-muted-foreground">
                  ${job.hourly_rate_min.toLocaleString()}/hour
                  {job.hourly_rate_max && ` - $${job.hourly_rate_max.toLocaleString()}/hour`}
                </span>
              )}
              
              {job.payment_type === 'fixed_price' && job.budget_range_min && (
                <span className="text-muted-foreground">
                  ${job.budget_range_min?.toLocaleString()}
                  {job.budget_range_max && ` - $${job.budget_range_max?.toLocaleString()}`}
                </span>
              )}
              
              {job.payment_terms && (
                <span className="text-muted-foreground">• {job.payment_terms}</span>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default JobSummaryCard;