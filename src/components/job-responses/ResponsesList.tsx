import { Card, CardContent } from "@/components/ui/card";
import JobResponseCard from "@/components/JobResponseCard";
import { JobResponse } from "@/hooks/useJobResponses";

interface ResponsesListProps {
  responses: JobResponse[];
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponse) => void;
  onMessage: (response: JobResponse) => void;
  onViewProfile: (lawyerId: string) => void;
  processingResponse: string | null;
}

const ResponsesList = ({
  responses,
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