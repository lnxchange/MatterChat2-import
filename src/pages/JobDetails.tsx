import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText } from "lucide-react";
import Navigation from "@/components/Navigation";
import JobDistributionStatus from "@/components/JobDistributionStatus";
import MessageDialog from "@/components/MessageDialog";
import { JobDetailsHeader } from "@/components/job-details/JobDetailsHeader";
import { JobKeyDetails } from "@/components/job-details/JobKeyDetails";
import { JobTimelineLocation } from "@/components/job-details/JobTimelineLocation";
import { JobActionsCard } from "@/components/job-details/JobActionsCard";
import { useJobDetails } from "@/hooks/useJobDetails";
import { MessageService } from "@/services/messageService";
import { FeeSplitRulesCard } from "@/components/job-details/FeeSplitRulesCard";
import { ClientBillingCard } from "@/components/job-details/ClientBillingCard";
import { RetainerAgreementCard } from "@/components/job-details/RetainerAgreementCard";
import { BillingApprovalsPanel } from "@/components/job-details/BillingApprovalsPanel";
import { ContingentReleasePanel } from "@/components/job-details/ContingentReleasePanel";

const JobDetails = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { jobId } = useParams();
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  const {
    job,
    responseCount,
    userHasResponded,
    loading,
    cancellingJob,
    handleCancelJob,
    getUrgencyColor,
    getConfidentialityColor
  } = useJobDetails(jobId, user);


  const handleSendMessage = async (messageContent: string, subject: string) => {
    if (!messageContent.trim() || !user?.id || !job?.posted_by) return;

    setSendingMessage(true);
    try {
      await MessageService.sendMessage(user.id, job.posted_by, subject, messageContent);
      setShowMessageDialog(false);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSendMessageWithAttachments = async (
    messageContent: string,
    subject: string,
    files: File[]
  ) => {
    if ((!messageContent.trim() && files.length === 0) || !user?.id || !job?.posted_by) return;

    setSendingMessage(true);
    try {
      const created = await MessageService.sendMessageReturning(
        user.id,
        job.posted_by,
        subject,
        messageContent
      );

      if (files.length) {
        await MessageService.uploadMessageAttachments(created.id, files, null);
      }
      setShowMessageDialog(false);
    } catch (error) {
      console.error('Error sending message with attachments:', error);
    } finally {
      setSendingMessage(false);
    }
  };

  if (!user || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
          <p className="text-center text-muted-foreground">Loading job details...</p>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
          <p className="text-center text-muted-foreground">Job not found.</p>
        </div>
      </div>
    );
  }

  const isJobAccepted = job.job_status === 'in_progress' || job.job_status === 'converted_to_matter';
  const canCancelJob = job.job_status === 'posted' && job.posted_by === user?.id;


  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
        {/* Back button */}
        <Button variant="ghost" onClick={() => navigate("/jobs")} className="mb-6">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Jobs
        </Button>

        <JobDetailsHeader 
          job={job} 
          isJobAccepted={isJobAccepted}
          getUrgencyColor={getUrgencyColor}
          getConfidentialityColor={getConfidentialityColor}
        />

        {/* Job Details Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          <JobKeyDetails job={job} />
          <JobTimelineLocation job={job} />
          <JobActionsCard 
            job={job}
            user={user}
            isJobAccepted={isJobAccepted}
            responseCount={responseCount}
            userHasResponded={userHasResponded}
            cancellingJob={cancellingJob}
            onCancelJob={handleCancelJob}
            onShowMessage={() => setShowMessageDialog(true)}
            onNavigateToResponses={() => navigate(`/jobs/${jobId}/responses`)}
            onNavigateToResponse={() => navigate(`/jobs/${jobId}/respond`)}
          />
        </div>

        {/* Description */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Job Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-wrap">{job.job_description}</p>
          </CardContent>
        </Card>

        {/* Additional Requirements */}
        {(job.required_skills?.length || job.document_requirements || job.special_requirements) && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Requirements & Specifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {job.required_skills?.length && (
                <div>
                  <h4 className="font-medium mb-2">Required Skills</h4>
                  <div className="flex flex-wrap gap-2">
                    {job.required_skills.map((skill, index) => (
                      <Badge key={index} variant="outline">{skill}</Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {job.document_requirements && (
                <div>
                  <h4 className="font-medium mb-2 flex items-center">
                    <FileText className="h-4 w-4 mr-2" />
                    Document Requirements
                  </h4>
                  <p className="text-muted-foreground">{job.document_requirements}</p>
                </div>
              )}

              {job.special_requirements && (
                <div>
                  <h4 className="font-medium mb-2">Special Requirements</h4>
                  <p className="text-muted-foreground">{job.special_requirements}</p>
                </div>
              )}

              {job.communication_preferences && (
                <div>
                  <h4 className="font-medium mb-2">Communication Preferences</h4>
                  <p className="text-muted-foreground">{job.communication_preferences}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Distribution Status - Only show for job poster */}
        {job.posted_by === user?.id && (
          <>
            <JobDistributionStatus jobId={job.id} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              <ContingentReleasePanel jobId={job.id} />
              <BillingApprovalsPanel jobId={job.id} />
              <ClientBillingCard jobId={job.id} />
              <FeeSplitRulesCard jobId={job.id} enabled={job.fee_split_enabled} />
              <RetainerAgreementCard jobId={job.id} />
            </div>
          </>
        )}

        {/* Message Dialog */}
        {showMessageDialog && (
          <MessageDialog
            isOpen={showMessageDialog}
            onClose={() => setShowMessageDialog(false)}
            onSend={handleSendMessage}
            onSendWithAttachments={handleSendMessageWithAttachments}
            recipientName="Job Poster"
            defaultSubject={job.job_title}
            allowCustomSubject={false}
            isSending={sendingMessage}
          />
        )}
      </div>
    </div>
  );
};

export default JobDetails;
