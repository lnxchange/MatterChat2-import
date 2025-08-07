import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Download, Calendar, User, Mail, FileEdit, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MatterQueries } from "@/lib/api/queries/matterQueries";

interface MatterDocument {
  id: string;
  file_name: string;
  file_url: string;
  folder_path: string | null;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  uploaded_at: string;
  document_category: 'correspondence' | 'drafts' | null;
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
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
  };
}

interface MatterDocumentsListProps {
  matterId: string;
}

export function MatterDocumentsList({ matterId }: MatterDocumentsListProps) {
  const [activeTab, setActiveTab] = useState<'correspondence' | 'drafts'>('correspondence');
  
  const { data: documents, isLoading, error } = useQuery({
    queryKey: ["matter-documents", matterId],
    queryFn: () => MatterQueries.getMatterDocuments(matterId),
  });

  const correspondenceDocuments = documents?.filter(doc => doc.document_category === 'correspondence') || [];
  const draftDocuments = documents?.filter(doc => doc.document_category === 'drafts') || [];

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "Unknown size";
    const mb = bytes / (1024 * 1024);
    return mb < 1 ? `${(bytes / 1024).toFixed(1)} KB` : `${mb.toFixed(1)} MB`;
  };

  const getFileTypeColor = (fileType: string | null) => {
    if (!fileType) return "bg-gray-100 text-gray-800";
    
    if (fileType.includes("pdf")) return "bg-red-100 text-red-800";
    if (fileType.includes("word") || fileType.includes("document")) return "bg-blue-100 text-blue-800";
    if (fileType.includes("image")) return "bg-green-100 text-green-800";
    if (fileType.includes("text")) return "bg-yellow-100 text-yellow-800";
    
    return "bg-gray-100 text-gray-800";
  };

  const getUploaderName = (profiles: MatterDocument['profiles']) => {
    if (profiles.first_name && profiles.last_name) {
      return `${profiles.first_name} ${profiles.last_name}`;
    }
    return profiles.practice_name || "Unknown";
  };

  const handleDownload = async (doc: MatterDocument) => {
    try {
      // Use folder_path if available, otherwise fall back to file_url for legacy documents
      const filePath = doc.folder_path || doc.file_url;
      
      const { data, error } = await supabase.storage
        .from('matter-documents')
        .createSignedUrl(filePath, 60);

      if (error) throw error;

      // Create a temporary link and trigger download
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

  const renderDocumentList = (docs: MatterDocument[], category: 'correspondence' | 'drafts') => {
    if (docs.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          <div className="flex flex-col items-center">
            {category === 'correspondence' ? (
              <Mail className="w-12 h-12 mb-4 opacity-50" />
            ) : (
              <FileEdit className="w-12 h-12 mb-4 opacity-50" />
            )}
            <p>No {category === 'correspondence' ? 'correspondence' : 'draft'} documents uploaded yet.</p>
            <p className="text-sm mt-2">
              {category === 'correspondence' 
                ? 'Upload formal communications, letters, and court filings here'
                : 'Upload work-in-progress documents and drafts here'
              }
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {docs.map((document) => (
          <div
            key={document.id}
            className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-start space-x-3 flex-1">
              {category === 'correspondence' ? (
                <Mail className="w-8 h-8 text-blue-600 mt-1" />
              ) : (
                <FileEdit className="w-8 h-8 text-orange-600 mt-1" />
              )}
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{document.file_name}</div>
                {document.description && (
                  <div className="text-sm text-muted-foreground mt-1">
                    {document.description}
                  </div>
                )}
                {/* Email metadata display */}
                {document.email_subject && (
                  <div className="text-sm text-muted-foreground mt-1">
                    <strong>Subject:</strong> {document.email_subject}
                  </div>
                )}
                {document.email_from && (
                  <div className="text-sm text-muted-foreground">
                    <strong>From:</strong> {document.email_from}
                  </div>
                )}
                {document.has_attachments && (
                  <div className="text-sm text-blue-600 mt-1">
                    📎 {document.attachment_count || 0} attachment{(document.attachment_count || 0) !== 1 ? 's' : ''}
                  </div>
                )}
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <User className="w-3 h-3" />
                    {getUploaderName(document.profiles)}
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(document.uploaded_at).toLocaleDateString()}
                  </div>
                  <span>{formatFileSize(document.file_size)}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-2 ml-4">
              {/* Parsing status badge */}
              {document.parsing_status === 'in_progress' && (
                <Badge variant="outline" className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                  Parsing...
                </Badge>
              )}
              {document.parsing_status === 'failed' && (
                <Badge variant="outline" className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                  Parse Failed
                </Badge>
              )}
              {document.parsing_status === 'completed' && document.has_attachments && (
                <Badge variant="outline" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                  Parsed
                </Badge>
              )}
              
              {document.file_type && (
                <Badge variant="secondary" className={getFileTypeColor(document.file_type)}>
                  {document.file_type.split('/')[1]?.toUpperCase() || 'FILE'}
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownload(document)}
              >
                <Download className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            <span>Loading documents...</span>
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
            <FileText className="w-5 h-5" />
            Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-red-600">
            Error loading documents. Please try again.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Documents
          </div>
          <div className="text-sm font-normal text-muted-foreground">
            {correspondenceDocuments.length + draftDocuments.length} total documents
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'correspondence' | 'drafts')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="correspondence" className="flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Correspondence ({correspondenceDocuments.length})
            </TabsTrigger>
            <TabsTrigger value="drafts" className="flex items-center gap-2">
              <FileEdit className="w-4 h-4" />
              Drafts ({draftDocuments.length})
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="correspondence" className="mt-4">
            {renderDocumentList(correspondenceDocuments, 'correspondence')}
          </TabsContent>
          
          <TabsContent value="drafts" className="mt-4">
            {renderDocumentList(draftDocuments, 'drafts')}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}