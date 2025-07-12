import { Button } from "@/components/ui/button";
import { Check, X, Reply, MessageSquare, FileText } from "lucide-react";
import { JobResponse } from "@/types/jobResponse";

interface ResponseActionsSectionProps {
  response: JobResponse;
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponse) => void;
  onMessage: (response: JobResponse) => void;
  onViewProfile: (lawyerId: string) => void;
  processingResponse: string | null;
}

const ResponseActionsSection = ({
  response,
  onAccept,
  onReject,
  onCounterOffer,
  onMessage,
  onViewProfile,
  processingResponse
}: ResponseActionsSectionProps) => {
  const whoseTurn = (response as any).whose_turn;
  const isYourTurn = whoseTurn === 'job_poster';
  const negotiationStatus = response.negotiationStatus;
  
  // Show actions for job posters when it's their turn or for new responses
  const showJobPosterActions = response.status === 'submitted' && (
    negotiationStatus === 'awaiting_your_response' || 
    negotiationStatus === 'new_response' || 
    isYourTurn
  );

  return (
    <div className="space-y-3 pt-4 border-t">
      {/* Turn indicator */}
      {whoseTurn && (
        <div className="flex items-center gap-2 text-sm">
          <div className={`w-2 h-2 rounded-full ${isYourTurn ? 'bg-primary' : 'bg-muted'}`} />
          <span className={isYourTurn ? 'text-primary font-medium' : 'text-muted-foreground'}>
            {isYourTurn ? "Your turn to respond" : "Waiting for lawyer's response"}
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {/* Show Accept/Reject/Counter for job posters when appropriate */}
        {showJobPosterActions && isYourTurn && (
          <>
            <Button
              onClick={() => onAccept(response.id, response.profiles.id)}
              disabled={processingResponse === response.id}
              className="flex-1 min-w-[140px] hover-scale"
            >
              <Check className="h-4 w-4 mr-2" />
              Accept Response
            </Button>
            
            <Button
              variant="outline"
              onClick={() => onReject(response.id)}
              disabled={processingResponse === response.id}
              className="hover-scale"
            >
              <X className="h-4 w-4 mr-2" />
              Reject
            </Button>
            
            <Button
              variant="outline"
              onClick={() => onCounterOffer(response)}
              disabled={processingResponse === response.id}
              className="hover-scale"
            >
              <Reply className="h-4 w-4 mr-2" />
              Counter Offer
            </Button>
          </>
        )}

        {/* Always show Message and View Profile */}
        <Button
          variant="outline"
          onClick={() => onMessage(response)}
          className="hover-scale"
        >
          <MessageSquare className="h-4 w-4 mr-2" />
          Message
        </Button>
        
        <Button
          variant="outline"
          onClick={() => onViewProfile(response.profiles.user_id)}
          className="hover-scale"
        >
          <FileText className="h-4 w-4 mr-2" />
          View Profile
        </Button>
      </div>
    </div>
  );
};

export default ResponseActionsSection;