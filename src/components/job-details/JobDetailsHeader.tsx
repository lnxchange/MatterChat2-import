import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Shield } from "lucide-react";

interface JobDetailsHeaderProps {
  job: any;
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