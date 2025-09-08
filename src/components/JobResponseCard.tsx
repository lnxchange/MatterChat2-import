import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History } from "lucide-react";
import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";
import { Job } from "@/types/domains/job.types";

interface JobResponseCardProps {
  response: JobResponseWithLawyer;
  job?: Job;
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponseWithLawyer) => void;
  onMessage: (response: JobResponseWithLawyer) => void;
  onViewProfile: (response: JobResponseWithLawyer) => void;
  processingResponse: string | null;
  onFinalizeJob?: (responseId: string, lawyerId: string) => void;
}
import ResponseStatusBadge from "./job-response/ResponseStatusBadge";
import PaymentProposalSection from "./job-response/PaymentProposalSection";
import PaymentComparisonSection from "./job-response/PaymentComparisonSection";
import TimelineSection from "./job-response/TimelineSection";
import NegotiationHistorySection from "./job-response/NegotiationHistorySection";
import ResponseActionsSection from "./job-response/ResponseActionsSection";
import LawyerInfoSection from "./job-response/LawyerInfoSection";
import { getDisplayName, getProfileLink } from "@/utils/displayHelpers";
import { ProfileImage } from "@/components/ProfileImage";
import { useNavigate } from "react-router-dom";

const JobResponseCard = ({
  response,
  job,
  onAccept,
  onReject,
  onCounterOffer,
  onMessage,
  onViewProfile,
  processingResponse,
  onFinalizeJob
}: JobResponseCardProps) => {
  const navigate = useNavigate();
  
  
  const getFallbackText = () => {
    const { first_name, last_name, practice_name } = response.lawyer;
    
    if (first_name || last_name) {
      return `${first_name || ''} ${last_name || ''}`.trim();
    }
    
    if (practice_name) return practice_name;
    return 'Anonymous User';
  };

  const handleProfileClick = () => {
    const userId = response.lawyer.user_id;
    console.log('Profile click - userId:', userId, 'lawyer:', response.lawyer);
    if (userId) {
      navigate(`/members/${userId}`);
    } else {
      console.warn('No user_id found for profile navigation');
    }
  };
  return (
    <Card key={response.id} className="border-l-4 border-l-primary animate-fade-in">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <ProfileImage
              src={response.lawyer.profile_picture}
              alt={`${getDisplayName(response.lawyer)} profile picture`}
              fallbackText={getFallbackText()}
              size="md"
              onClick={handleProfileClick}
            />
            <div>
              <CardTitle className="text-lg">
                <button
                  onClick={handleProfileClick}
                  className="text-left hover:text-primary transition-colors"
                >
                  {getDisplayName(response.lawyer)}
                </button>
              </CardTitle>
              <div className="space-y-1">
                <span className="text-sm text-muted-foreground">
                  Latest: {new Date(response.created_at).toLocaleDateString()}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {/* threadCount removed - not available in domain types */}
                  <Badge variant="secondary" className="text-xs">
                    Current Position
                  </Badge>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ResponseStatusBadge response={response} />
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Proposal Details */}
        <div className="space-y-4">
          {job ? (
            <PaymentComparisonSection job={job} response={response} />
          ) : (
            <PaymentProposalSection response={response} />
          )}
          <TimelineSection response={response} />
        </div>

        {/* Counter Terms */}
        {response.counter_terms && (
          <div>
            <p className="text-sm text-muted-foreground mb-2">Counter Terms</p>
            <p className="text-sm bg-muted p-3 rounded">{response.counter_terms}</p>
          </div>
        )}

        {/* Special Requirements */}
        {response.special_requirements && (
          <div>
            <p className="text-sm text-muted-foreground mb-2">Special Requirements</p>
            <p className="text-sm bg-muted p-3 rounded">{response.special_requirements}</p>
          </div>
        )}

        <LawyerInfoSection response={response} />

        <NegotiationHistorySection response={response} />

        <ResponseActionsSection
          response={response}
          onAccept={onAccept}
          onReject={onReject}
          onCounterOffer={onCounterOffer}
          onMessage={onMessage}
          onViewProfile={onViewProfile}
          processingResponse={processingResponse}
          onFinalizeJob={onFinalizeJob}
          showViewNegotiation={false}
        />
      </CardContent>
    </Card>
  );
};

export default JobResponseCard;