import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, MapPin, Clock, DollarSign, Calendar, Users, FileText, Shield, Send, Eye, MessageSquare, X, Briefcase, CheckCircle } from "lucide-react";
import Navigation from "@/components/Navigation";
import JobDistributionStatus from "@/components/JobDistributionStatus";
import MessageDialog from "@/components/MessageDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface Job {
  id: string;
  job_title: string;
  job_description: string;
  practice_area_required: string;
  urgency_level: string;
  job_status: string;
  posted_by: string;
  hourly_rate?: number;
  fixed_budget?: number;
  payment_type?: string;
  payment_terms?: string;
  posted_date: string;
  location_requirements?: string;
  confidentiality_level: string;
  estimated_hours?: number;
  matter_complexity: string;
  client_industry?: string;
  client_name_coded?: string;
  timeline_deadline?: string;
  preferred_start_date?: string;
  document_requirements?: string;
  special_requirements?: string;
  required_skills?: string[];
  communication_preferences?: string;
  distribution_method?: string;
  milestones?: Array<{
    id: string;
    title: string;
    description: string | null;
    amount: number;
    due_date: string | null;
    order_index: number;
    milestone_type: string;
    status: string;
  }>;
}

const JobDetails = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { jobId } = useParams();
  const { toast } = useToast();
  const [job, setJob] = useState<Job | null>(null);
  const [responseCount, setResponseCount] = useState(0);
  const [userHasResponded, setUserHasResponded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [cancellingJob, setCancellingJob] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!jobId) {
      navigate("/jobs");
      return;
    }
    loadJob();
  }, [user, jobId, navigate]);

  // Redirect to matter details if job is converted to matter
  useEffect(() => {
    const checkForMatterRedirect = async () => {
      if (job && job.job_status === 'converted_to_matter') {
        // Get the matter_id from the job and redirect
        const { data: jobWithMatter, error } = await supabase
          .from('jobs')
          .select('matter_id')
          .eq('id', jobId)
          .single();

        if (!error && jobWithMatter?.matter_id) {
          navigate(`/matters/${jobWithMatter.matter_id}`);
        }
      }
    };
    
    checkForMatterRedirect();
  }, [job, jobId, navigate]);

  const loadJob = async () => {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select(`
          *,
          milestones(
            id,
            title,
            description,
            amount,
            due_date,
            status,
            milestone_type,
            order_index
          )
        `)
        .eq('id', jobId)
        .single();

      if (error) throw error;
      if (data) {
        setJob(data);
        
        // Fetch response data
        await loadResponseData(data);
      }
    } catch (error) {
      console.error('Error loading job:', error);
      navigate("/jobs");
    } finally {
      setLoading(false);
    }
  };

  const loadResponseData = async (jobData: Job) => {
    try {
      // Get response count
      const { count } = await supabase
        .from('job_responses')
        .select('*', { count: 'exact', head: true })
        .eq('job_id', jobId);

      setResponseCount(count || 0);

      // Check if current user has responded
      if (user) {
        const { data: userProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', user.id)
          .single();

        if (userProfile) {
          const { data: userResponse } = await supabase
            .from('job_responses')
            .select('id')
            .eq('job_id', jobId)
            .eq('lawyer_id', userProfile.id)
            .maybeSingle();

          setUserHasResponded(!!userResponse);
        }
      }
    } catch (error) {
      console.error('Error loading response data:', error);
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'urgent': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const getConfidentialityColor = (level: string) => {
    switch (level) {
      case 'strict': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const handleSendMessage = async (messageContent: string, subject: string) => {
    if (!messageContent.trim()) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user?.id,
          recipient_id: job?.posted_by,
          subject: subject,
          content: messageContent.trim(),
        });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: "Your message has been sent to the job poster",
      });

      setShowMessageDialog(false);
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

  const handleCancelJob = async () => {
    setCancellingJob(true);
    try {
      const { error } = await supabase
        .from('jobs')
        .update({ job_status: 'cancelled' })
        .eq('id', jobId);

      if (error) throw error;

      toast({
        title: "Job Cancelled",
        description: "The job post has been cancelled successfully",
      });

      // Refresh the job data to show updated status
      await loadJob();
    } catch (error) {
      console.error('Error cancelling job:', error);
      toast({
        title: "Error",
        description: "Failed to cancel job",
        variant: "destructive",
      });
    } finally {
      setCancellingJob(false);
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

        {/* Job Header */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <CardTitle className="text-2xl">{job.job_title}</CardTitle>
                  {isJobAccepted && (
                    <Badge variant="default" className="bg-green-100 text-green-800">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Active Matter
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-base">
                  {job.client_name_coded && `${job.client_name_coded} • `}
                  {job.client_industry}
                </CardDescription>
              </div>
              <div className="flex flex-col space-y-2 ml-4">
                <Badge variant={getUrgencyColor(job.urgency_level)}>
                  {job.urgency_level} urgency
                </Badge>
                <Badge variant={getConfidentialityColor(job.confidentiality_level)}>
                  <Shield className="h-3 w-3 mr-1" />
                  {job.confidentiality_level} confidentiality
                </Badge>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Job Details Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          {/* Key Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Key Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center">
                <Badge variant="outline" className="mr-2">{job.practice_area_required}</Badge>
              </div>
              <div className="flex items-center">
                <Badge variant="outline">{job.matter_complexity} complexity</Badge>
              </div>
              
              {/* Payment Information */}
              {job.payment_type && (
                <div className="space-y-3">
                  <div className="flex items-start space-x-2">
                    <DollarSign className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm">Payment:</span>
                        <Badge variant="outline">
                          {job.payment_type === 'hourly' ? 'Hourly Rate' : 
                           job.payment_type === 'fixed_price' ? 'Fixed Price' : 'Open to Offer'}
                        </Badge>
                      </div>
                      
                      {job.payment_type === 'hourly' && job.hourly_rate && (
                        <div className="text-lg font-semibold text-primary">
                          ${job.hourly_rate.toLocaleString()}/hour
                        </div>
                      )}
                      
                      {job.payment_type === 'fixed_price' && job.fixed_budget && (
                        <div className="text-lg font-semibold text-primary">
                          ${job.fixed_budget.toLocaleString()}
                        </div>
                      )}
                      
                      {job.payment_terms && (
                        <div className="text-sm text-muted-foreground">
                          Terms: {job.payment_terms}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              {/* Enhanced Milestones for fixed-price jobs */}
              {job.payment_type === 'fixed_price' && job.milestones && job.milestones.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <span className="font-medium text-sm">Payment Milestones:</span>
                  </div>
                  <div className="ml-6 space-y-3">
                    {job.milestones
                      .sort((a, b) => a.order_index - b.order_index)
                      .map((milestone) => (
                        <div key={milestone.id} className="border rounded-lg p-3 bg-muted/30">
                          <div className="flex items-center justify-between mb-2">
                            <div className="font-medium text-sm">{milestone.title}</div>
                            <Badge 
                              variant={milestone.status === 'completed' ? 'default' : 
                                      milestone.status === 'in_progress' ? 'secondary' : 'outline'}
                              className="text-xs"
                            >
                              {milestone.status}
                            </Badge>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            ${milestone.amount.toLocaleString()}
                            {milestone.due_date && (
                              <span> • Due: {new Date(milestone.due_date).toLocaleDateString()}</span>
                            )}
                          </div>
                          {milestone.description && (
                            <div className="text-xs text-muted-foreground mt-2 bg-background/50 p-2 rounded">
                              {milestone.description}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              )}
              
              {job.estimated_hours && (
                <div className="flex items-center">
                  <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>{job.estimated_hours} hours estimated</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Timeline & Location */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Timeline & Location</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center">
                <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                <span>Posted {new Date(job.posted_date).toLocaleDateString()}</span>
              </div>
              {job.preferred_start_date && (
                <div className="flex items-center">
                  <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>Start: {new Date(job.preferred_start_date).toLocaleDateString()}</span>
                </div>
              )}
              {job.timeline_deadline && (
                <div className="flex items-center">
                  <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>Deadline: {new Date(job.timeline_deadline).toLocaleDateString()}</span>
                </div>
              )}
              {job.location_requirements && (
                <div className="flex items-center">
                  <MapPin className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>{job.location_requirements}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Action Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {job.posted_by === user?.id ? "Manage Job" : isJobAccepted ? "Matter Status" : "Apply Now"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {job.posted_by === user?.id ? (
                // Job poster view
                <>
                  {isJobAccepted ? (
                    <div className="text-center space-y-3">
                      <div className="flex items-center justify-center space-x-2 text-green-600">
                        <Briefcase className="h-5 w-5" />
                        <span className="font-medium">Active Matter</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        This job has been accepted and is now an active matter.
                      </p>
                    </div>
                  ) : (
                    <>
                      <Button 
                        className="w-full"
                        onClick={() => navigate(`/jobs/${jobId}/responses`)}
                        disabled={job.job_status === 'cancelled'}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        View Responses ({responseCount})
                      </Button>
                      
                      {canCancelJob && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" className="w-full">
                              <X className="h-4 w-4 mr-2" />
                              Cancel Job
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Cancel Job Post</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to cancel this job post? This action cannot be undone.
                                All pending responses will be notified that the job has been cancelled.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Keep Job Active</AlertDialogCancel>
                              <AlertDialogAction 
                                onClick={handleCancelJob}
                                disabled={cancellingJob}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                {cancellingJob ? "Cancelling..." : "Cancel Job"}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </>
                  )}
                  
                  <div className="text-sm text-muted-foreground text-center">
                    {job.job_status === 'cancelled' ? (
                      <span className="text-destructive font-medium">Job Cancelled</span>
                    ) : isJobAccepted ? (
                      <span className="text-green-600 font-medium">Matter Active</span>
                    ) : responseCount === 0 ? (
                      "No responses yet" 
                    ) : (
                      `${responseCount} response${responseCount > 1 ? 's' : ''} received`
                    )}
                  </div>
                </>
              ) : (
                // Potential responder view
                <>
                  {isJobAccepted ? (
                    <div className="text-center space-y-2">
                      <div className="flex items-center justify-center space-x-2 text-green-600">
                        <CheckCircle className="h-5 w-5" />
                        <span className="font-medium">Job Accepted</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        This job has been accepted by another lawyer and is no longer available.
                      </p>
                    </div>
                  ) : userHasResponded ? (
                    <div className="text-center space-y-2">
                      <div className="text-sm text-muted-foreground mb-2">
                        You have already responded to this job
                      </div>
                      <Button 
                        variant="outline" 
                        className="w-full"
                        onClick={() => navigate(`/jobs/${jobId}/negotiation`)}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        View Negotiation
                      </Button>
                      <Button 
                        variant="outline" 
                        className="w-full"
                        onClick={() => setShowMessageDialog(true)}
                      >
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Message Job Poster
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Button 
                        className="w-full"
                        onClick={() => navigate(`/jobs/${jobId}/respond`)}
                        disabled={job.job_status !== 'posted'}
                      >
                        <Send className="h-4 w-4 mr-2" />
                        Submit Response
                      </Button>
                      <Button 
                        variant="outline" 
                        className="w-full"
                        onClick={() => setShowMessageDialog(true)}
                      >
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Message Job Poster
                      </Button>
                    </div>
                  )}
                  <div className="text-sm text-muted-foreground text-center">
                    {isJobAccepted ? (
                      "This opportunity is no longer available"
                    ) : (
                      `${responseCount} other response${responseCount !== 1 ? 's' : ''} submitted`
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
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
          <JobDistributionStatus jobId={job.id} />
        )}

        {/* Message Dialog */}
        {showMessageDialog && (
          <MessageDialog
            isOpen={showMessageDialog}
            onClose={() => setShowMessageDialog(false)}
            onSend={handleSendMessage}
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
