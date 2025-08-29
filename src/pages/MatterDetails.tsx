import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useParams, Link, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Users, FileText, Calendar, DollarSign, Upload, Plus, Briefcase, CheckCircle, MessageCircle, AlertCircle } from "lucide-react";
import Navigation from "@/components/Navigation";
import { MatterQueries } from "@/lib/api/queries/matterQueries";
import MessageDialog from "@/components/MessageDialog";
import { useMessages } from "@/hooks/useMessages";
import { MatterDocumentAttachments } from "@/components/MatterDocumentAttachments";
import { ProposeChangeDialog } from "@/components/ProposeChangeDialog";
import { ChangeRequestCard } from "@/components/ChangeRequestCard";
import { ChangeRequestApproval } from "@/components/ChangeRequestApproval";
import { useMatterChangeRequests, useApproveChangeRequest, useImplementChangeRequest } from "@/hooks/useMatterChangeRequests";
import { AgreedJobTermsCard } from "@/components/matter/AgreedJobTermsCard";
import { MessageService } from "@/services/messageService";
import { MatterDocumentsSection } from "@/components/documents/MatterDocumentsSection";
import { MatterDocumentsFeed } from "@/components/documents/MatterDocumentsFeed";
import { getDisplayName, getProfileLink } from "@/utils/displayHelpers";

interface MatterData {
  id: string;
  title: string;
  description: string;
  status: string;
  start_date: string;
  last_activity_at: string;
  jobs: {
    id: string;
    job_title: string;
    job_description: string;
    practice_area_required: string;
    payment_type: string;
    hourly_rate?: number;
    fixed_budget?: number;
    payment_terms?: string;
    urgency_level: string;
    confidentiality_level: string;
    timeline_deadline?: string;
    estimated_hours?: number;
    matter_complexity: string;
    milestones: Array<{
      id: string;
      title: string;
      description: string | null;
      amount: number;
      due_date: string | null;
      order_index: number;
      milestone_type: string;
      status: string;
    }>;
  };
  matter_participants: Array<{
    id: string;
    role: string;
    joined_at: string;
    status: string;
    joined_via_job_id: string;
    profiles: {
      id: string;
      user_id: string;
      first_name: string;
      last_name: string;
      email: string;
      practice_areas: string[];
      profile_picture?: string;
      practice_name?: string;
    };
  }>;
}

interface Document {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size: number;
  description?: string;
  uploaded_at: string;
  // New email metadata fields
  email_date?: string | null;
  email_from?: string | null;
  email_to?: string | null;
  email_subject?: string | null;
  has_attachments?: boolean | null;
  attachment_count?: number | null;
  original_message_id?: string | null;
  parsing_status?: string | null;
  requires_manual_review?: boolean | null;
  file_mime_type?: string | null;
  parent_document_id?: string | null;
  profiles: {
    first_name: string;
    last_name: string;
    practice_name?: string;
  };
}

const MatterDetails = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { matterId } = useParams();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  
  // Check if we should highlight the documents section
  const highlightDocuments = searchParams.get('tab') === 'documents';
  const [matter, setMatter] = useState<MatterData | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState<any>(null);
  const [proposeChangeOpen, setProposeChangeOpen] = useState(false);
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false);
  const [selectedChangeRequest, setSelectedChangeRequest] = useState<any>(null);
  
  const { startNewMessage, sendingMessage } = useMessages();
  
  // Change request hooks
  const { data: changeRequests = [], isLoading: changeRequestsLoading } = useMatterChangeRequests(matterId || '');
  const approveChangeRequest = useApproveChangeRequest();
  const implementChangeRequest = useImplementChangeRequest();

  useEffect(() => {
    if (!matterId || !user) {
      return;
    }
    loadMatterDetails();
    loadDocuments();
  }, [user, matterId]);

  // Scroll to documents section if highlighted
  useEffect(() => {
    if (highlightDocuments && matter) {
      setTimeout(() => {
        const documentsSection = document.querySelector('[data-section="documents"]');
        if (documentsSection) {
          documentsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }
  }, [highlightDocuments, matter]);

  const loadMatterDetails = async () => {
    try {
      setLoading(true);
      const data = await MatterQueries.getMatterDetails(matterId!);
      setMatter(data);
    } catch (error) {
      console.error('Error loading matter details:', error);
      toast({
        title: "Error",
        description: "Failed to load matter details",
        variant: "destructive"
      });
      setMatter(null);
    } finally {
      setLoading(false);
    }
  };

  const loadDocuments = async () => {
    try {
      setDocumentsLoading(true);
      const data = await MatterQueries.getMatterDocuments(matterId!);
      setDocuments(data);
    } catch (error) {
      console.error('Error loading documents:', error);
      toast({
        title: "Error",
        description: "Failed to load documents",
        variant: "destructive"
      });
    } finally {
      setDocumentsLoading(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // File size limit: 10MB
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please select a file smaller than 10MB",
        variant: "destructive"
      });
      return;
    }

    try {
      setUploading(true);
      await MatterQueries.uploadMatterDocument(matterId!, file);
      
      toast({
        title: "File uploaded",
        description: "Document has been uploaded successfully"
      });

      // Reload documents
      await loadDocuments();
    } catch (error) {
      console.error('Error uploading file:', error);
      toast({
        title: "Upload failed",
        description: "Failed to upload document",
        variant: "destructive"
      });
    } finally {
      setUploading(false);
      // Reset file input
      event.target.value = '';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getUserRole = () => {
    if (!user || !matter) return null;
    
    // Check if user is the poster
    const userProfile = matter.matter_participants.find(p => p.profiles.email === user.email);
    if (userProfile) return userProfile.role;
    
    return null;
  };

  if (!user || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-8">
          <p className="text-center text-muted-foreground">Loading matter details...</p>
        </div>
      </div>
    );
  }

  if (!matter && !loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-8">
          <Button variant="ghost" onClick={() => navigate("/dashboard")} className="mb-6">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <Card>
            <CardContent className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium mb-2">Matter Not Found</h3>
              <p className="text-muted-foreground mb-4">
                The matter you're looking for doesn't exist or you don't have access to view it.
              </p>
              <Button onClick={() => navigate("/dashboard")}>
                Return to Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const userRole = getUserRole();
  const isPoster = matter.matter_participants.some(p => p.profiles.email === user.email && p.role === 'lead_lawyer');

  const handleMessageParticipant = (participant: any) => {
    setSelectedParticipant(participant);
    setMessageDialogOpen(true);
  };

  const handleSendMessage = async (content: string, subject: string) => {
    if (!selectedParticipant) return;
    
    const matterSubject = subject || `Re: ${matter.title}`;
    await startNewMessage(content, matterSubject, selectedParticipant.profiles.id);
    setMessageDialogOpen(false);
    setSelectedParticipant(null);
  };

  const handleSendMessageWithAttachments = async (
    content: string,
    subject: string,
    files: File[]
  ) => {
    if (!selectedParticipant || (!content.trim() && files.length === 0) || !user?.id) return;

    const matterSubject = subject || `Re: ${matter?.title}`;

    try {
      const created = await MessageService.sendMessageReturning(
        user.id,
        selectedParticipant.profiles.id,
        matterSubject,
        content
      );

      if (files.length) {
        await MessageService.uploadMessageAttachments(created.id, files, matter?.id ?? null);
      }

      setMessageDialogOpen(false);
      setSelectedParticipant(null);
    } catch (err) {
      console.error('Error sending message with attachments:', err);
    }
  };

  const handleViewChangeRequestDetails = (requestId: string) => {
    const request = changeRequests.find(r => r.id === requestId);
    if (request) {
      setSelectedChangeRequest(request);
      setApprovalDialogOpen(true);
    }
  };

  const handleApproveChangeRequest = (requestId: string) => {
    const request = changeRequests.find(r => r.id === requestId);
    if (request) {
      setSelectedChangeRequest(request);
      setApprovalDialogOpen(true);
    }
  };

  const handleImplementChangeRequest = async (requestId: string) => {
    try {
      await implementChangeRequest.mutateAsync(requestId);
      toast({
        title: "Change implemented",
        description: "The approved change has been applied.",
      });
    } catch (error) {
      console.error('Error implementing change request:', error);
      toast({
        title: "Implementation failed",
        description: "We couldn't apply this change.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-8">
        {/* Back button */}
        <Button variant="ghost" onClick={() => navigate("/dashboard")} className="mb-6">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>

        {/* Matter Header */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <CardTitle className="text-2xl">{matter.title}</CardTitle>
                  <Badge variant="default" className="bg-green-100 text-green-800">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Active Matter
                  </Badge>
                </div>
                <CardDescription className="text-base">
                  {matter.description}
                </CardDescription>
                {(matter.jobs as any).poster && (
                  <div className="flex items-center gap-2 mt-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={(matter.jobs as any).poster.profile_picture} />
                      <AvatarFallback className="text-sm">
                        {(matter.jobs as any).poster.first_name?.[0] || '?'}{(matter.jobs as any).poster.last_name?.[0] || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm text-muted-foreground">
                      Posted by {(matter.jobs as any).poster.first_name || 'Unknown'} {(matter.jobs as any).poster.last_name || 'User'}
                      {(matter.jobs as any).poster.practice_name && ` • ${(matter.jobs as any).poster.practice_name}`}
                    </span>
                    <Link 
                      to={`/members/${(matter.jobs as any).posted_by}`} 
                      className="text-sm text-primary hover:underline"
                    >
                      View profile
                    </Link>
                  </div>
                )}
              </div>
              <div className="flex items-center space-x-2 ml-4">
                <Briefcase className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Started: {new Date(matter.start_date).toLocaleDateString()}
                </span>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Content Grid */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <AgreedJobTermsCard matter={matter} />
            {/* Team Section */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center">
                    <Users className="h-5 w-5 mr-2" />
                    Team Members
                  </CardTitle>
                  <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => navigate(`/matters/${matterId}/add-team-member`)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Lawyer
                      </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {matter.matter_participants.map((participant) => (
                    <div key={participant.id} className="flex items-center space-x-3">
                      <Avatar>
                        <AvatarImage src={participant.profiles.profile_picture} />
                        <AvatarFallback>
                          {(participant.profiles.first_name?.[0] || '?')}{(participant.profiles.last_name?.[0] || '?')}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="font-medium">
                          {getProfileLink(participant.profiles) ? (
                            <Link
                              to={`/members/${getProfileLink(participant.profiles)}`}
                              className="hover:text-primary transition-colors"
                            >
                              {getDisplayName(participant.profiles)}
                            </Link>
                          ) : (
                            <span>{getDisplayName(participant.profiles)}</span>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {participant.role === 'lead_lawyer' ? 'Lead Lawyer' : 'Contributing Lawyer'}
                          {participant.profiles.practice_areas && (
                            <span> • {participant.profiles.practice_areas.join(', ')}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleMessageParticipant(participant)}
                          className="h-8"
                        >
                          <MessageCircle className="h-3 w-3 mr-1" />
                          Message
                        </Button>
                        <Badge variant="outline" className="text-xs">
                          Joined {new Date(participant.joined_at).toLocaleDateString()}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Change Requests Section */}
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="flex items-center">
                      <AlertCircle className="h-5 w-5 mr-2" />
                      Change Requests
                    </CardTitle>
                    <CardDescription>
                      Track proposed changes to matter details, billing terms, and milestones
                    </CardDescription>
                  </div>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => setProposeChangeOpen(true)}
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    Propose Change
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {changeRequestsLoading ? (
                  <div className="text-center py-6">
                    <p className="text-muted-foreground">Loading change requests...</p>
                  </div>
                ) : changeRequests.length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-muted-foreground">No change requests yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {changeRequests.map((request) => (
                      <ChangeRequestCard
                        key={request.id}
                        changeRequest={request}
                        onViewDetails={handleViewChangeRequestDetails}
                        onApprove={handleApproveChangeRequest}
                        onImplement={handleImplementChangeRequest}
                        currentUserId={user?.id || ''}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Documents Section */}
            <Card className={highlightDocuments ? "ring-2 ring-primary/20 border-primary/40" : ""} data-section="documents">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center">
                    <FileText className="h-5 w-5 mr-2" />
                    Documents
                    {highlightDocuments && (
                      <Badge variant="outline" className="ml-2 text-xs">
                        Highlighted
                      </Badge>
                    )}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <MatterDocumentsFeed matterId={matterId!} />
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Job Details */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Job Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="font-medium text-sm">Practice Area</div>
                  <Badge variant="outline" className="mt-1">
                    {matter.jobs.practice_area_required}
                  </Badge>
                </div>
                
                <div>
                  <div className="font-medium text-sm">Complexity</div>
                  <Badge variant="outline" className="mt-1">
                    {matter.jobs.matter_complexity}
                  </Badge>
                </div>

                {/* Payment Information */}
                <div>
                  <div className="font-medium text-sm mb-2">Payment</div>
                  <div className="space-y-2">
                    <Badge variant="outline">
                      {matter.jobs.payment_type === 'hourly' ? 'Hourly Rate' : 'Fixed Price'}
                    </Badge>
                    {matter.jobs.payment_type === 'hourly' && matter.jobs.hourly_rate && (
                      <div className="text-lg font-semibold text-primary">
                        ${matter.jobs.hourly_rate.toLocaleString()}/hour
                      </div>
                    )}
                    {matter.jobs.payment_type === 'fixed_price' && matter.jobs.fixed_budget && (
                      <div className="text-lg font-semibold text-primary">
                        ${matter.jobs.fixed_budget.toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                {matter.jobs.estimated_hours && (
                  <div>
                    <div className="font-medium text-sm">Estimated Hours</div>
                    <div className="text-muted-foreground">{matter.jobs.estimated_hours} hours</div>
                  </div>
                )}

                {matter.jobs.timeline_deadline && (
                  <div>
                    <div className="font-medium text-sm">Deadline</div>
                    <div className="text-muted-foreground">
                      {new Date(matter.jobs.timeline_deadline).toLocaleDateString()}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Milestones */}
            {matter.jobs.milestones && matter.jobs.milestones.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center text-lg">
                    <DollarSign className="h-5 w-5 mr-2" />
                    Payment Milestones
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {matter.jobs.milestones
                      .sort((a, b) => a.order_index - b.order_index)
                      .map((milestone) => (
                        <div key={milestone.id} className="border rounded-lg p-3">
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
                            <div className="text-xs text-muted-foreground mt-2 bg-muted/30 p-2 rounded">
                              {milestone.description}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Message Dialog */}
      <MessageDialog
        isOpen={messageDialogOpen}
        onClose={() => {
          setMessageDialogOpen(false);
          setSelectedParticipant(null);
        }}
        onSend={handleSendMessage}
        onSendWithAttachments={handleSendMessageWithAttachments}
        recipientName={selectedParticipant ? `${selectedParticipant.profiles.first_name || 'Unknown'} ${selectedParticipant.profiles.last_name || 'User'}` : ''}
        defaultSubject={`Re: ${matter?.title || 'Matter'}`}
        isSending={sendingMessage}
      />

      {/* Propose Change Dialog */}
      {matter && (
        <ProposeChangeDialog
          open={proposeChangeOpen}
          onOpenChange={setProposeChangeOpen}
          matterId={matterId!}
          currentMatter={{
            title: matter.title,
            description: matter.description,
            billing_type: undefined, // These would come from the matter data structure
            payment_terms: undefined,
            hourly_rate: matter.jobs.hourly_rate,
            estimated_completion_date: undefined,
          }}
        />
      )}

      {/* Change Request Approval Dialog */}
      {selectedChangeRequest && (
        <ChangeRequestApproval
          open={approvalDialogOpen}
          onOpenChange={(open) => {
            setApprovalDialogOpen(open);
            if (!open) setSelectedChangeRequest(null);
          }}
          changeRequest={selectedChangeRequest}
        />
      )}
    </div>
  );
};

export default MatterDetails;