import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface JobResponsesHeaderProps {
  jobId: string;
  jobTitle: string;
  responseCount: number;
}

const JobResponsesHeader = ({ jobId, jobTitle, responseCount }: JobResponsesHeaderProps) => {
  const navigate = useNavigate();

  return (
    <div className="flex items-center gap-4 mb-6">
      <Button
        variant="outline"
        size="sm"
        onClick={() => navigate(`/jobs/${jobId}`)}
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Job
      </Button>
      <div>
        <h1 className="text-3xl font-bold">Job Responses</h1>
        <p className="text-muted-foreground">
          Review and manage responses to "{jobTitle}"
        </p>
      </div>
    </div>
  );
};

export default JobResponsesHeader;