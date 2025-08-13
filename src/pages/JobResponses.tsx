import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import CounterOfferDialog from "@/components/CounterOfferDialog";
import MessageDialog from "@/components/MessageDialog";
import JobResponsesHeader from "@/components/job-responses/JobResponsesHeader";
import JobSummaryCard from "@/components/job-responses/JobSummaryCard";
import ResponsesList from "@/components/job-responses/ResponsesList";
import ErrorBoundary from "@/components/ErrorBoundary";
import { MessageService } from "@/services/messageService";
import { useJobResponses } from "@/hooks/useJobResponses";
import { JobResponse } from "@/types/jobResponse";
import { 
  acceptJobAsIs,
  acceptJobResponse,
  rejectJobResponse,
  submitCounterOffer,
  sendJobMessage,
  getCounterOfferInitialData,
  finalizeAcceptedJob
} from "@/utils/jobResponseActions";

const JobResponses = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const { 
    job, 
    responses, 
    loading, 
    processingResponse, 
    setProcessingResponse, 
    refetch 
  } = useJobResponses(jobId);
  
  // Dialog state
  const [counterOfferResponse, setCounterOfferResponse] = useState<JobResponse | null>(null);
  const [messagingResponse, setMessagingResponse] = useState<JobResponse | null>(null);
  const [submittingCounterOffer, setSubmittingCounterOffer] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  const handleAcceptResponse = async (responseId: string, lawyerId: string) => {
    if (!jobId || !job) return;
    
    setProcessingResponse(responseId);

    try {
      await acceptJobAsIs(responseId, lawyerId, jobId, job);

      toast({
        title: "Job Accepted As-Is",
        description: "The job has been accepted with your original terms and a matter has been created"
      });

      refetch();
    } catch (error) {
      console.error("Error accepting job as-is:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to accept job. Please try again.",
        variant: "destructive"
      });
    } finally {
      setProcessingResponse(null);
    }
  };

  const handleRejectResponse = async (responseId: string) => {
    setProcessingResponse(responseId);

    try {
      await rejectJobResponse(responseId);

      toast({
        title: "Response Rejected",
        description: "The response has been rejected"
      });

      refetch();
    } catch (error) {
      console.error("Error rejecting response:", error);
      toast({
        title: "Error",
        description: "Failed to reject response",
        variant: "destructive"
      });
    } finally {
      setProcessingResponse(null);
    }
  };

  const handleCounterOffer = (response: JobResponse) => {
    // Only allow counter-offers if it's the user's turn
    const canCounter = (response as any).whose_turn === "job_poster";
    if (!canCounter) {
      toast({
        title: "Cannot Counter",
        description: "It's the lawyer's turn to respond to your last counter-offer.",
        variant: "destructive"
      });
      return;
    }
    setCounterOfferResponse(response);
  };

  const handleSubmitCounterOffer = async (counterOfferData: any) => {
    if (!counterOfferResponse || !jobId || !user?.id || !job) return;

    setSubmittingCounterOffer(true);
    try {
      await submitCounterOffer(jobId, user.id, counterOfferData, counterOfferResponse, job);

      toast({
        title: "Counter Offer Sent",
        description: "Your counter offer has been sent to the lawyer"
      });

      setCounterOfferResponse(null);
      refetch();
    } catch (error) {
      console.error("Error submitting counter offer:", error);
      toast({
        title: "Error",
        description: "Failed to submit counter offer",
        variant: "destructive"
      });
    } finally {
      setSubmittingCounterOffer(false);
    }
  };

  const handleFinalizeJob = async (responseId: string, lawyerId: string) => {
    if (!jobId || !job) return;
    
    setProcessingResponse(responseId);

    try {
      await finalizeAcceptedJob(responseId, lawyerId, jobId, job);

      toast({
        title: "Job Finalized",
        description: "The job has been finalized and a matter has been created. Work can now begin."
      });

      // Navigate to the matter page
      navigate(`/matters`);
    } catch (error) {
      console.error("Error finalizing job:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to finalize job. Please try again.",
        variant: "destructive"
      });
    } finally {
      setProcessingResponse(null);
    }
  };

  const handleSendMessage = async (messageContent: string, subject: string) => {
    if (!messageContent.trim() || !messagingResponse || !user?.id || !job) return;

    setSendingMessage(true);
    try {
      await sendJobMessage(
        user.id,
        messagingResponse.profiles.user_id,
        subject,
        messageContent
      );

      toast({
        title: "Message Sent",
        description: `Your message has been sent to ${messagingResponse.profiles.first_name} ${messagingResponse.profiles.last_name}`,
      });

      setMessagingResponse(null);
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSendMessageWithAttachments = async (
    messageContent: string,
    subject: string,
    files: File[]
  ) => {
    if ((!messageContent.trim() && files.length === 0) || !messagingResponse || !user?.id || !job) return;

    setSendingMessage(true);
    try {
      const created = await MessageService.sendMessageReturning(
        user.id,
        messagingResponse.profiles.user_id,
        subject,
        messageContent
      );

      if (files.length) {
        await MessageService.uploadMessageAttachments(created.id, files, null);
      }

      toast({
        title: "Message Sent",
        description: `Your message has been sent to ${messagingResponse.profiles.first_name} ${messagingResponse.profiles.last_name}`,
      });

      setMessagingResponse(null);
    } catch (error) {
      console.error('Error sending message with attachments:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Loading responses...</div>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8">
          <div className="text-center">Job not found</div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto py-8 px-4">
          <div className="max-w-6xl mx-auto">
            <JobResponsesHeader 
              jobId={jobId!}
              jobTitle={job.job_title}
              responseCount={responses.length}
            />

            <JobSummaryCard 
              job={job}
              responseCount={responses.length}
            />

            <ResponsesList
              responses={responses}
              job={job}
              onAccept={handleAcceptResponse}
              onReject={handleRejectResponse}
              onCounterOffer={handleCounterOffer}
              onMessage={setMessagingResponse}
              onViewProfile={(lawyerId) => navigate(`/members/${lawyerId}`)}
              processingResponse={processingResponse}
              onFinalizeJob={handleFinalizeJob}
            />

            {/* Dialogs */}
            {counterOfferResponse && (
              <CounterOfferDialog
                isOpen={!!counterOfferResponse}
                onClose={() => setCounterOfferResponse(null)}
                onSubmit={handleSubmitCounterOffer}
                recipientName={`${counterOfferResponse.profiles.first_name} ${counterOfferResponse.profiles.last_name}`}
                initialData={getCounterOfferInitialData(counterOfferResponse)}
                isSubmitting={submittingCounterOffer}
              />
            )}

            {messagingResponse && (
              <MessageDialog
                isOpen={!!messagingResponse}
                onClose={() => setMessagingResponse(null)}
                onSend={handleSendMessage}
                onSendWithAttachments={handleSendMessageWithAttachments}
                recipientName={`${messagingResponse.profiles.first_name} ${messagingResponse.profiles.last_name}`}
                defaultSubject={job.job_title}
                allowCustomSubject={false}
                isSending={sendingMessage}
              />
            )}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default JobResponses;