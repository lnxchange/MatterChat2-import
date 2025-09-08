import { Card, CardContent } from "@/components/ui/card";
import JobResponseCard from "@/components/JobResponseCard";
import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";
import { Job } from "@/types/domains";

interface PaymentComparableJob {
  payment_type: 'hourly' | 'fixed_price' | 'open_to_offer';
  hourly_rate: number | null;
  fixed_budget: number | null;
  payment_terms: string | null;
}

interface ResponsesListProps {
  responses: JobResponseWithLawyer[];
  job?: PaymentComparableJob; // Job data for payment comparison
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponseWithLawyer) => void;
  onMessage: (response: JobResponseWithLawyer) => void;
  onViewProfile: (response: JobResponseWithLawyer) => void;
  processingResponse: string | null;
  onFinalizeJob?: (responseId: string, lawyerId: string) => void;
}

const ResponsesList = ({
  responses,
  job,
  onAccept,
  onReject,
  onCounterOffer,
  onMessage,
  onViewProfile,
  processingResponse,
  onFinalizeJob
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
          job={job as Job}
          onAccept={onAccept}
          onReject={onReject}
          onCounterOffer={onCounterOffer}
          onMessage={onMessage}
          onViewProfile={onViewProfile}
          processingResponse={processingResponse}
          onFinalizeJob={onFinalizeJob}
        />
      ))}
    </div>
  );
};

export default ResponsesList;