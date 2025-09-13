import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useJobDetails } from "@/hooks/useJobDetails";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { JobDetailsHeader } from "@/components/job-details/JobDetailsHeader";
import { JobKeyDetails } from "@/components/job-details/JobKeyDetails";
import { JobTimelineLocation } from "@/components/job-details/JobTimelineLocation";
import { JobActionsCard } from "@/components/job-details/JobActionsCard";
import { MessageDialog } from "@/components/MessageDialog";

const JobDetails = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  // Fetch job details using the hook
  const { job, responseCount, userResponseStatus, loading, isJobCancellable } = useJobDetails(jobId, user);

  const handleSendMessage = useCallback(async (message: string) => {
    setSendingMessage(true);
    try {
      // Message sending logic would go here
      console.log("Sending message:", message);
      setShowMessageDialog(false);
    } catch (error) {
      console.error("Error sending message:", error);
    } finally {
      setSendingMessage(false);
    }
  }, []);

  const handleSendMessageWithAttachments = useCallback(async (message: string, attachments: File[]) => {
    setSendingMessage(true);
    try {
      // Message sending with attachments logic would go here
      console.log("Sending message with attachments:", message, attachments);
      setShowMessageDialog(false);
    } catch (error) {
      console.error("Error sending message with attachments:", error);
    } finally {
      setSendingMessage(false);
    }
  }, []);

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Please sign in to view job details.</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Job not found</p>
      </div>
    );
  }

  // Use any type to bypass type conflicts during transition
  const jobData = job as any;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/jobs')}
          className="mb-6"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Jobs
        </Button>

        <JobDetailsHeader job={jobData} responseCount={responseCount} userResponseStatus={userResponseStatus} user={user} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <JobKeyDetails job={jobData} user={user} />
          <JobTimelineLocation job={jobData} user={user} />
          <JobActionsCard job={jobData} user={user} isJobCancellable={isJobCancellable} />
        </div>

        {/* Job Description */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Job Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-wrap">
              {jobData.job_description || 'No description provided.'}
            </p>
          </CardContent>
        </Card>

        {/* Requirements Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Requirements & Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {jobData.required_skills && jobData.required_skills.length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Required Skills</h4>
                <div className="flex flex-wrap gap-2">
                  {jobData.required_skills.map((skill: string, index: number) => (
                    <span key={index} className="px-2 py-1 bg-secondary text-secondary-foreground rounded-md text-sm">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {jobData.document_requirements && (
              <div>
                <h4 className="font-medium mb-2">Document Requirements</h4>
                <p className="text-muted-foreground">{jobData.document_requirements}</p>
              </div>
            )}

            {jobData.special_requirements && (
              <div>
                <h4 className="font-medium mb-2">Special Requirements</h4>
                <p className="text-muted-foreground">{jobData.special_requirements}</p>
              </div>
            )}

            {jobData.communication_preferences && (
              <div>
                <h4 className="font-medium mb-2">Communication Preferences</h4>
                <p className="text-muted-foreground">{jobData.communication_preferences}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Distribution status and additional details for job poster */}
        {user.id === jobData.posted_by && (
          <>
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Distribution Status</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Job distribution method: {jobData.distribution_method || 'jobs_board'}
                </p>
              </CardContent>
            </Card>

            {jobData.fee_split_enabled && (
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Fee Split Configuration</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">Fee splitting is enabled for this job.</p>
                </CardContent>
              </Card>
            )}
          </>
        )}

        <MessageDialog
          isOpen={showMessageDialog}
          onClose={() => setShowMessageDialog(false)}
          recipientName="Job Poster"
          title={`Send Message About: ${jobData.job_title}`}
          onSend={handleSendMessage}
          onSendWithAttachments={handleSendMessageWithAttachments}
          sendingMessage={sendingMessage}
        />
      </div>
    </div>
  );
};

export default JobDetails;