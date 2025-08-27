import React from "react";
import { Button } from "@/components/ui/button";
import { MessageSquare, UserCheck, Ban, DollarSign, User, Eye, CheckCircle } from "lucide-react";
import { JobResponse } from "@/types/jobResponse";
import { useNavigate } from "react-router-dom";

interface ResponseActionsSectionProps {
  response: JobResponse;
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponse) => void;
  onMessage: (response: JobResponse) => void;
  onViewProfile: (response: JobResponse) => void;
  processingResponse: string | null;
  showViewNegotiation?: boolean;
  onFinalizeJob?: (responseId: string, lawyerId: string) => void;
}

const ResponseActionsSection = ({
  response,
  onAccept,
  onReject,
  onCounterOffer,
  onMessage,
  onViewProfile,
  processingResponse,
  showViewNegotiation = false,
  onFinalizeJob
}: ResponseActionsSectionProps) => {
  const navigate = useNavigate();

  return (
    <div className="space-y-3 pt-4 border-t">
      <div className="flex flex-wrap gap-2">
        {(showViewNegotiation || response.showViewNegotiation) ? (
          <Button
            variant="default"
            size="sm"
            onClick={() => navigate(`/jobs/${response.job_id}/negotiate/${response.id}`)}
            disabled={processingResponse === response.id}
          >
            <Eye className="h-4 w-4 mr-2" />
            View Negotiation
          </Button>
        ) : response.negotiationStatus === 'accepted_awaiting_finalization' && onFinalizeJob ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => onFinalizeJob(response.id, response.lawyer_id)}
              disabled={processingResponse === response.id}
              className="flex flex-col items-center justify-center h-auto py-2 px-3"
            >
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                <span>Accept Job</span>
              </div>
              <span className="text-xs text-foreground/80 mt-1">Accept negotiated terms and begin work</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onCounterOffer(response)}
              disabled={processingResponse === response.id}
              className="flex flex-col items-center justify-center h-auto py-2 px-3"
            >
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                <span>Counter-offer</span>
              </div>
              <span className="text-xs text-muted-foreground mt-1">Propose different terms</span>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                variant="default"
                size="sm"
                onClick={() => onAccept(response.id, response.lawyer_id)}
                disabled={processingResponse === response.id}
                className="flex flex-col items-center justify-center h-auto py-2 px-3"
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4" />
                  <span>Accept Job - As-Is</span>
                </div>
                <span className="text-xs text-foreground/80 mt-1">Accept with original terms</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => onCounterOffer(response)}
                disabled={processingResponse === response.id}
                className="flex flex-col items-center justify-center h-auto py-2 px-3"
              >
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  <span>Submit Counter-Offer</span>
                </div>
                <span className="text-xs text-muted-foreground mt-1">Propose different terms</span>
              </Button>
            </div>
          </>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => onMessage(response)}
          disabled={processingResponse === response.id}
        >
          <MessageSquare className="h-4 w-4 mr-2" />
          Message
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onViewProfile(response)}
          disabled={processingResponse === response.id}
        >
          <User className="h-4 w-4 mr-2" />
          View Profile
        </Button>
      </div>
    </div>
  );
};

export default ResponseActionsSection;