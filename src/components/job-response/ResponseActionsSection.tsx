import React from "react";
import { Button } from "@/components/ui/button";
import { MessageSquare, UserCheck, Ban, DollarSign, User, Eye, CheckCircle } from "lucide-react";
import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";
import { useNavigate } from "react-router-dom";

interface ResponseActionsSectionProps {
  response: JobResponseWithLawyer;
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponseWithLawyer) => void;
  onMessage: (response: JobResponseWithLawyer) => void;
  onViewProfile: (response: JobResponseWithLawyer) => void;
  processingResponse: string | null;
  onFinalizeJob?: (responseId: string, lawyerId: string) => void;
  showViewNegotiation?: boolean; // legacy prop, handled in parent
}

const ResponseActionsSection = ({
  response,
  onAccept,
  onReject,
  onCounterOffer,
  onMessage,
  onViewProfile,
  processingResponse,
  onFinalizeJob,
}: ResponseActionsSectionProps) => {
  const navigate = useNavigate();

  const isProcessing = processingResponse === response.id;
  
  const handleViewNegotiation = () => {
    navigate(`/jobs/${response.job_id}/negotiation/${response.lawyer_id}`);
  };

  // Simplified status check based on domain types
  const canAccept = response.status === 'submitted' && response.is_active;
  const canCounter = response.status === 'submitted' && response.is_active;
  const isAccepted = response.status === 'accepted';

  return (
    <div className="border-t pt-4">
      <div className="flex flex-wrap gap-2">
        {canAccept && (
          <Button
            onClick={() => onAccept(response.id, response.lawyer_id)}
            disabled={isProcessing}
            size="sm"
            className="flex-1 sm:flex-none"
          >
            <UserCheck className="h-4 w-4 mr-1" />
            Accept
          </Button>
        )}
        
        {canCounter && (
          <Button
            onClick={() => onCounterOffer(response)}
            variant="outline"
            disabled={isProcessing}
            size="sm"
            className="flex-1 sm:flex-none"
          >
            <DollarSign className="h-4 w-4 mr-1" />
            Counter Offer
          </Button>
        )}

        {isAccepted && onFinalizeJob && (
          <Button
            onClick={() => onFinalizeJob(response.id, response.lawyer_id)}
            disabled={isProcessing}
            size="sm"
            className="flex-1 sm:flex-none"
          >
            <CheckCircle className="h-4 w-4 mr-1" />
            Finalize
          </Button>
        )}

        <Button
          onClick={() => onMessage(response)}
          variant="outline"
          disabled={isProcessing}
          size="sm"
          className="flex-1 sm:flex-none"
        >
          <MessageSquare className="h-4 w-4 mr-1" />
          Message
        </Button>

        <Button
          onClick={() => onViewProfile(response)}
          variant="outline"
          disabled={isProcessing}
          size="sm"
          className="flex-1 sm:flex-none"
        >
          <User className="h-4 w-4 mr-1" />
          View Profile
        </Button>

        {response.negotiation_round > 1 && (
          <Button
            onClick={handleViewNegotiation}
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none"
          >
            <Eye className="h-4 w-4 mr-1" />
            View Negotiation
          </Button>
        )}

        {!isAccepted && (
          <Button
            onClick={() => onReject(response.id)}
            variant="destructive"
            disabled={isProcessing}
            size="sm"
            className="flex-1 sm:flex-none"
          >
            <Ban className="h-4 w-4 mr-1" />
            Reject
          </Button>
        )}
      </div>
    </div>
  );
};

export default ResponseActionsSection;