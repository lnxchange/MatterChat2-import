import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { MapPin, Clock, Calendar } from "lucide-react";

interface Job {
  posted_date: string;
  preferred_start_date: string | null;
  timeline_deadline: string | null;
  location_requirements: string | null;
}

interface JobTimelineLocationProps {
  job: Job;
}

export const JobTimelineLocation = ({ job }: JobTimelineLocationProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Timeline & Location</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center">
          <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
          <span>Posted {new Date(job.posted_date).toLocaleDateString()}</span>
        </div>
        {job.preferred_start_date && (
          <div className="flex items-center">
            <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
            <span>Start: {new Date(job.preferred_start_date).toLocaleDateString()}</span>
          </div>
        )}
        {job.timeline_deadline && (
          <div className="flex items-center">
            <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
            <span>Deadline: {new Date(job.timeline_deadline).toLocaleDateString()}</span>
          </div>
        )}
        {job.location_requirements && (
          <div className="flex items-center">
            <MapPin className="h-4 w-4 mr-2 text-muted-foreground" />
            <span>{job.location_requirements}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};