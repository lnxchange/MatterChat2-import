import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "react-router-dom";

interface Poster {
  profile_picture: string;
  first_name: string;
  last_name: string;
  practice_name: string | null;
}

interface Job {
  job_title: string;
  posted_by: string;
  poster?: Poster | null;
  practice_area_required: string;
  urgency_level: 'urgent' | 'high' | 'standard' | 'low' | 'medium' | 'flexible';
  payment_type: 'hourly' | 'fixed_price' | 'open_to_offer';
  hourly_rate: number | null;
  fixed_budget: number | null;
  payment_terms: string | null;
}

interface JobSummaryCardProps {
  job: Job;
  responseCount: number;
}

const JobSummaryCard = ({ job, responseCount }: JobSummaryCardProps) => {
  return (
    <Card className="mb-6">
      <CardHeader>
        {job.poster && (
          <div className="flex items-center gap-2 mb-3 p-3 bg-muted/50 rounded-lg">
            <Avatar className="h-8 w-8">
              <AvatarImage src={job.poster.profile_picture} />
              <AvatarFallback className="text-sm">
                {job.poster.first_name?.[0]}{job.poster.last_name?.[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <span className="text-sm font-medium">
                {job.poster.first_name} {job.poster.last_name}
                {job.poster.practice_name && ` • ${job.poster.practice_name}`}
              </span>
            </div>
            <Link 
              to={`/members/${job.posted_by}`} 
              className="text-xs text-primary hover:underline"
            >
              View profile
            </Link>
          </div>
        )}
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
              
              {job.payment_type === 'hourly' && job.hourly_rate && (
                <span className="text-muted-foreground">
                  ${job.hourly_rate.toLocaleString()}/hour
                </span>
              )}
              
              {job.payment_type === 'fixed_price' && job.fixed_budget && (
                <span className="text-muted-foreground">
                  ${job.fixed_budget?.toLocaleString()}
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