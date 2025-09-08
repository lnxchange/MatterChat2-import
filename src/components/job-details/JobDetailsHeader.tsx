import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CheckCircle, Shield } from "lucide-react";
import { Link } from "react-router-dom";

interface Poster {
  profile_picture: string;
  first_name: string;
  last_name: string;
  practice_name: string | null;
}

interface Job {
  job_title: string;
  client_name_coded: string | null;
  client_industry: string;
  posted_by: string;
  poster: Poster | null;
  urgency_level: string;
  confidentiality_level: string;
}

interface JobDetailsHeaderProps {
  job: Job;
  isJobAccepted: boolean;
  getUrgencyColor: (urgency: string) => string;
  getConfidentialityColor: (level: string) => string;
}

export const JobDetailsHeader = ({ 
  job, 
  isJobAccepted, 
  getUrgencyColor, 
  getConfidentialityColor 
}: JobDetailsHeaderProps) => {
  return (
    <Card className="mb-6">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <CardTitle className="text-2xl">{job.job_title}</CardTitle>
              {isJobAccepted && (
                <Badge variant="default" className="bg-green-100 text-green-800">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Active Matter
                </Badge>
              )}
            </div>
            <CardDescription className="text-base">
              {job.client_name_coded && `${job.client_name_coded} • `}
              {job.client_industry}
            </CardDescription>
            {job.poster && (
              <div className="flex items-center gap-2 mt-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={job.poster.profile_picture} />
                  <AvatarFallback className="text-sm">
                    {job.poster.first_name?.[0]}{job.poster.last_name?.[0]}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm text-muted-foreground">
                  Posted by {job.poster.first_name} {job.poster.last_name}
                  {job.poster.practice_name && ` • ${job.poster.practice_name}`}
                </span>
                <Link 
                  to={`/members/${job.posted_by}`} 
                  className="text-sm text-primary hover:underline"
                >
                  View profile
                </Link>
              </div>
            )}
          </div>
          <div className="flex flex-col space-y-2 ml-4">
            <Badge variant={getUrgencyColor(job.urgency_level) as "default" | "destructive" | "outline" | "secondary"}>
              {job.urgency_level} urgency
            </Badge>
            <Badge variant={getConfidentialityColor(job.confidentiality_level) as "default" | "destructive" | "outline" | "secondary"}>
              <Shield className="h-3 w-3 mr-1" />
              {job.confidentiality_level} confidentiality
            </Badge>
          </div>
        </div>
      </CardHeader>
    </Card>
  );
};