import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History } from "lucide-react";
import { JobResponse, JobResponseCardProps } from "@/types/jobResponse";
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
  
  const getDisplayName = () => {
    const { first_name, last_name, display_name, practice_name, email } = response.profiles;
    
    if (first_name || last_name) {
      return `${first_name || ''} ${last_name || ''}`.trim();
    }
    
    if (display_name) return display_name;
    if (practice_name) return practice_name;
    if (email) return email.split('@')[0];
    return 'Anonymous User';
  };
  
  const getFallbackText = () => {
    const { first_name, last_name, practice_name, email } = response.profiles;
    
    if (first_name || last_name) {
      return `${first_name || ''} ${last_name || ''}`.trim();
    }
    
    if (practice_name) return practice_name;
    if (email) return email;
    return 'Anonymous User';
  };

  const handleProfileClick = () => {
    if (response.profiles.user_id) {
      navigate(`/members/${response.profiles.user_id}`);
    } else {
      onViewProfile(response);
    }
  };
  return (
    <Card key={response.id} className="border-l-4 border-l-primary animate-fade-in">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <ProfileImage
              src={response.profiles.profile_picture}
              alt={`${getDisplayName()} profile picture`}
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
                  {getDisplayName()}
                </button>
              </CardTitle>
              <CardDescription>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span>Latest: {new Date(response.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {response.threadCount && response.threadCount > 1 && (
                    <Badge variant="outline" className="text-xs">
                      <History className="h-3 w-3 mr-1" />
                      {response.threadCount} exchanges
                    </Badge>
                  )}
                  <Badge variant="secondary" className="text-xs">
                    Current Position
                  </Badge>
                </div>
              </CardDescription>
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