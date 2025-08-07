import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { FileText, Download, Calendar, User, Paperclip, ChevronDown, ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MatterQueries } from "@/lib/api/queries/matterQueries";

interface AttachmentDocument {
  id: string;
  file_name: string;
  file_url: string;
  folder_path: string | null;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  uploaded_at: string;
  parent_document_id: string | null;
  profiles: {
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
  };
}

interface ParentDocument {
  id: string;
  file_name: string;
  email_subject: string | null;
  email_from: string | null;
  email_date: string | null;
  attachment_count: number | null;
  attachments: AttachmentDocument[];
}

interface MatterDocumentAttachmentsProps {
  matterId: string;
}

export function MatterDocumentAttachments({ matterId }: MatterDocumentAttachmentsProps) {
  const [expandedEmails, setExpandedEmails] = useState<Set<string>>(new Set());

  const { data: attachmentData, isLoading, error } = useQuery({
    queryKey: ["matter-document-attachments", matterId],
    queryFn: async () => {
      // Get all documents with attachments (parent emails)
      const { data: parentDocuments, error: parentError } = await supabase
        .from('matter_documents')
        .select(`
          id,
          file_name,
          email_subject,
          email_from,
          email_date,
          attachment_count,
          profiles:uploaded_by_profile_id(first_name, last_name, practice_name)
        `)
        .eq('matter_id', matterId)
        .eq('has_attachments', true)
        .not('attachment_count', 'is', null)
        .gt('attachment_count', 0);

      if (parentError) throw parentError;

      // Get all attachment documents
      const parentIds = parentDocuments.map(doc => doc.id);
      if (parentIds.length === 0) return [];

      const { data: attachments, error: attachmentError } = await supabase
        .from('matter_documents')
        .select(`
          id,
          file_name,
          file_url,
          folder_path,
          file_type,
          file_size,
          description,
          uploaded_at,
          parent_document_id
        `)
        .in('parent_document_id', parentIds)
        .order('uploaded_at', { ascending: false });

      if (attachmentError) throw attachmentError;

      // Group attachments by parent document
      const groupedData: ParentDocument[] = parentDocuments.map(parent => ({
        ...parent,
        attachments: attachments ? attachments
          .filter(att => att.parent_document_id === parent.id)
          .map(att => ({
            ...att,
            profiles: {
              first_name: null,
              last_name: null,
              practice_name: null
            }
          })) : []
      }));

      return groupedData;
    },
  });

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "Unknown size";
    const mb = bytes / (1024 * 1024);
    return mb < 1 ? `${(bytes / 1024).toFixed(1)} KB` : `${mb.toFixed(1)} MB`;
  };

  const getFileTypeColor = (fileType: string | null) => {
    if (!fileType) return "bg-secondary text-secondary-foreground";
    
    if (fileType.includes("pdf")) return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
    if (fileType.includes("word") || fileType.includes("document")) return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    if (fileType.includes("image")) return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
    if (fileType.includes("text")) return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
    
    return "bg-secondary text-secondary-foreground";
  };

  const getUploaderName = (profiles: AttachmentDocument['profiles']) => {
    if (profiles.first_name && profiles.last_name) {
      return `${profiles.first_name} ${profiles.last_name}`;
    }
    return profiles.practice_name || "Unknown";
  };

  const handleDownload = async (doc: AttachmentDocument) => {
    try {
      const filePath = doc.folder_path || doc.file_url;
      
      const { data, error } = await supabase.storage
        .from('matter-documents')
        .createSignedUrl(filePath, 60);

      if (error) throw error;

      const link = document.createElement('a');
      link.href = data.signedUrl;
      link.download = doc.file_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Download error:', error);
    }
  };

  const toggleEmailExpanded = (emailId: string) => {
    const newExpanded = new Set(expandedEmails);
    if (newExpanded.has(emailId)) {
      newExpanded.delete(emailId);
    } else {
      newExpanded.add(emailId);
    }
    setExpandedEmails(newExpanded);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Paperclip className="w-5 h-5" />
            Email Attachments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-pulse">Loading attachments...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Paperclip className="w-5 h-5" />
            Email Attachments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-destructive">
            Error loading attachments. Please try again.
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!attachmentData || attachmentData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Paperclip className="w-5 h-5" />
            Email Attachments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <div className="flex flex-col items-center">
              <Paperclip className="w-12 h-12 mb-4 opacity-50" />
              <p>No email attachments found.</p>
              <p className="text-sm mt-2">
                Email attachments will appear here after emails are uploaded and parsed.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalAttachments = attachmentData.reduce((sum, email) => sum + email.attachments.length, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Paperclip className="w-5 h-5" />
            Email Attachments
          </div>
          <div className="text-sm font-normal text-muted-foreground">
            {totalAttachments} attachments from {attachmentData.length} emails
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {attachmentData.map((email) => (
            <div key={email.id} className="border rounded-lg">
              <Button
                variant="ghost"
                className="w-full justify-between p-4 h-auto"
                onClick={() => toggleEmailExpanded(email.id)}
              >
                <div className="flex items-center gap-3 text-left">
                  <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                  <div>
                    <div className="font-medium">
                      {email.email_subject || email.file_name}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {email.email_from && (
                        <span>From: {email.email_from}</span>
                      )}
                      {email.email_date && (
                        <span className="ml-2">
                          {new Date(email.email_date).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {email.attachments.length} attachment{email.attachments.length !== 1 ? 's' : ''}
                  </Badge>
                  {expandedEmails.has(email.id) ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </div>
              </Button>

              {expandedEmails.has(email.id) && (
                <>
                  <Separator />
                  <div className="p-4 space-y-3">
                    {email.attachments.map((attachment) => (
                      <div
                        key={attachment.id}
                        className="flex items-center justify-between p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start space-x-3 flex-1">
                          <Paperclip className="w-4 h-4 text-muted-foreground mt-1 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">{attachment.file_name}</div>
                            {attachment.description && (
                              <div className="text-sm text-muted-foreground mt-1">
                                {attachment.description}
                              </div>
                            )}
                            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <User className="w-3 h-3" />
                                {getUploaderName(attachment.profiles)}
                              </div>
                              <div className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {new Date(attachment.uploaded_at).toLocaleDateString()}
                              </div>
                              <span>{formatFileSize(attachment.file_size)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2 ml-4">
                          {attachment.file_type && (
                            <Badge variant="secondary" className={getFileTypeColor(attachment.file_type)}>
                              {attachment.file_type.split('/')[1]?.toUpperCase() || 'FILE'}
                            </Badge>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(attachment)}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}