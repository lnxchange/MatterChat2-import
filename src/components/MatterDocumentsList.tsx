import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, Download, Calendar, User } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface MatterDocument {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  uploaded_at: string;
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
  const { data: documents, isLoading } = useQuery({
    queryKey: ["matter-documents", matterId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("matter_documents")
        .select(`
          *,
          profiles:uploaded_by_profile_id (
            first_name,
            last_name,
            practice_name
          )
        `)
        .eq("matter_id", matterId)
        .order("uploaded_at", { ascending: false });

      if (error) throw error;
      return data as MatterDocument[];
    },
  });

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
      // Create a temporary link to download the file
      const link = window.document.createElement('a');
      link.href = doc.file_url;
      link.download = doc.file_name;
      link.target = '_blank';
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
    } catch (error) {
      console.error("Download error:", error);
    }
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
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="w-5 h-5" />
          Documents ({documents?.length || 0})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {documents && documents.length > 0 ? (
            documents.map((document) => (
              <div
                key={document.id}
                className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start space-x-3 flex-1">
                  <FileText className="w-8 h-8 text-muted-foreground mt-1" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{document.file_name}</div>
                    {document.description && (
                      <div className="text-sm text-muted-foreground mt-1">
                        {document.description}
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
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No documents uploaded yet</p>
              <p className="text-sm mt-2">Upload documents to share with the team</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}