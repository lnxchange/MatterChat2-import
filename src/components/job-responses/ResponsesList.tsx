import { Card, CardContent } from "@/components/ui/card";
import JobResponseCard from "@/components/JobResponseCard";
import { JobResponse } from "@/types/jobResponse";

interface ResponsesListProps {
  responses: JobResponse[];
  job?: any; // Job data for payment comparison
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponse) => void;
  onMessage: (response: JobResponse) => void;
  onViewProfile: (lawyerId: string) => void;
  processingResponse: string | null;
}

const ResponsesList = ({
  responses,
  job,
  onAccept,
  onReject,
  onCounterOffer,
  onMessage,
  onViewProfile,
  processingResponse
}: ResponsesListProps) => {
  if (responses.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">No responses received yet</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {responses.map((response) => (
        <JobResponseCard
          key={response.id}
          response={response}
          job={job}
          onAccept={onAccept}
          onReject={onReject}
          onCounterOffer={onCounterOffer}
          onMessage={onMessage}
          onViewProfile={onViewProfile}
          processingResponse={processingResponse}
        />
      ))}
    </div>
  );
};

export default ResponsesList;