import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, User, Download } from "lucide-react";
import { MatterDocument, DocumentCategoryConfig } from "@/types/domains/document.types";

interface DocumentCardProps {
  document: MatterDocument;
  categoryConfig: DocumentCategoryConfig;
  onDownload: (doc: MatterDocument) => void;
}

export function DocumentCard({ document, categoryConfig, onDownload }: DocumentCardProps) {
  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "Unknown size";
    const mb = bytes / (1024 * 1024);
    return mb < 1 ? `${(bytes / 1024).toFixed(1)} KB` : `${mb.toFixed(1)} MB`;
  };

  const getFileTypeColor = (fileType: string | null) => {
    if (!fileType) return "bg-muted text-muted-foreground";
    
    if (fileType.includes("pdf")) return "bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300";
    if (fileType.includes("word") || fileType.includes("document")) return "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300";
    if (fileType.includes("image")) return "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300";
    if (fileType.includes("text")) return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300";
    
    return "bg-muted text-muted-foreground";
  };

  const getUploaderName = (profiles: MatterDocument['profiles']) => {
    if (profiles.first_name && profiles.last_name) {
      return `${profiles.first_name} ${profiles.last_name}`;
    }
    return profiles.practice_name || "Unknown";
  };

  const getParsingStatusBadge = () => {
    switch (document.parsing_status) {
      case 'in_progress':
        return (
          <Badge 
            variant="outline" 
            className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300"
            aria-label="Document is currently being parsed"
          >
            Parsing...
          </Badge>
        );
      case 'failed':
        return (
          <Badge 
            variant="outline" 
            className="bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300"
            aria-label="Document parsing failed"
          >
            Parse Failed
          </Badge>
        );
      case 'completed':
        return (
          <Badge 
            variant="outline" 
            className="bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300"
            aria-label="Document successfully parsed"
          >
            Parsed
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
      role="article"
      aria-labelledby={`document-title-${document.id}`}
    >
      <div className="flex items-start space-x-3 flex-1">
        <categoryConfig.icon 
          className={`w-8 h-8 mt-1 ${categoryConfig.iconColor}`}
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <div 
            id={`document-title-${document.id}`}
            className="font-medium truncate"
          >
            {document.file_name}
          </div>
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
            <div className="text-sm text-primary mt-1" aria-label={`${document.attachment_count || 0} attachments`}>
              📎 {document.attachment_count || 0} attachment{(document.attachment_count || 0) !== 1 ? 's' : ''}
            </div>
          )}
          
          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <User className="w-3 h-3" aria-hidden="true" />
              <span aria-label={`Uploaded by ${getUploaderName(document.profiles)}`}>
                {getUploaderName(document.profiles)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="w-3 h-3" aria-hidden="true" />
              <time dateTime={document.uploaded_at}>
                {new Date(document.uploaded_at).toLocaleDateString()}
              </time>
            </div>
            <span aria-label={`File size: ${formatFileSize(document.file_size)}`}>
              {formatFileSize(document.file_size)}
            </span>
          </div>
        </div>
      </div>
      
      <div className="flex items-center space-x-2 ml-4">
        {getParsingStatusBadge()}
        
        {document.file_type && (
          <Badge 
            variant="secondary" 
            className={getFileTypeColor(document.file_type)}
            aria-label={`File type: ${document.file_type}`}
          >
            {document.file_type.split('/')[1]?.toUpperCase() || 'FILE'}
          </Badge>
        )}
        
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDownload(document)}
          aria-label={`Download ${document.file_name}`}
        >
          <Download className="w-4 h-4" />
          <span className="sr-only">Download</span>
        </Button>
      </div>
    </div>
  );
}