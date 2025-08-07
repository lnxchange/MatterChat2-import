import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Mail, FileEdit, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { MatterQueries } from "@/lib/api/queries/matterQueries";
import { MatterDocument, DocumentCategory, DocumentCategoryConfig } from "@/types/domains/document.types";
import { DocumentCard } from "@/components/documents/DocumentCard";
import { EmptyDocumentState } from "@/components/documents/EmptyDocumentState";
import { useDocumentDownload } from "@/hooks/useDocumentDownload";

interface MatterDocumentsListProps {
  matterId: string;
}

// Document category configuration
const DOCUMENT_CATEGORIES: Record<DocumentCategory, DocumentCategoryConfig> = {
  correspondence: {
    key: 'correspondence',
    label: 'Correspondence',
    icon: Mail,
    description: 'Upload formal communications, letters, and court filings here',
    emptyStateMessage: 'No correspondence documents uploaded yet.',
    iconColor: 'text-primary',
  },
  drafts: {
    key: 'drafts',
    label: 'Drafts',
    icon: FileEdit,
    description: 'Upload work-in-progress documents and drafts here',
    emptyStateMessage: 'No draft documents uploaded yet.',
    iconColor: 'text-orange-600',
  },
};

// Type guard for tab value changes
const isValidDocumentCategory = (value: string): value is DocumentCategory => {
  return Object.keys(DOCUMENT_CATEGORIES).includes(value as DocumentCategory);
};

export function MatterDocumentsList({ matterId }: MatterDocumentsListProps) {
  const [activeTab, setActiveTab] = useState<DocumentCategory>('correspondence');
  const { downloadDocument } = useDocumentDownload();
  
  const { data: documents, isLoading, error } = useQuery({
    queryKey: ["matter-documents", matterId],
    queryFn: () => MatterQueries.getMatterDocuments(matterId),
  });

  const correspondenceDocuments = documents?.filter(doc => doc.document_category === 'correspondence') || [];
  const draftDocuments = documents?.filter(doc => doc.document_category === 'drafts') || [];

  const handleTabChange = (value: string) => {
    if (isValidDocumentCategory(value)) {
      setActiveTab(value);
    }
  };

  const renderDocumentList = (docs: MatterDocument[], category: DocumentCategory) => {
    const categoryConfig = DOCUMENT_CATEGORIES[category];
    
    if (docs.length === 0) {
      return <EmptyDocumentState categoryConfig={categoryConfig} />;
    }

    return (
      <div className="space-y-4" role="list" aria-label={`${categoryConfig.label} documents`}>
        {docs.map((document) => (
          <DocumentCard
            key={document.id}
            document={document}
            categoryConfig={categoryConfig}
            onDownload={downloadDocument}
          />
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
          <div className="flex items-center justify-center py-8" role="status" aria-live="polite">
            <Loader2 className="w-6 h-6 animate-spin mr-2" aria-hidden="true" />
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
          <div className="text-center py-8 text-destructive" role="alert">
            Error loading documents. Please try again.
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalDocuments = correspondenceDocuments.length + draftDocuments.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5" aria-hidden="true" />
            Documents
          </div>
          <div className="text-sm font-normal text-muted-foreground" aria-live="polite">
            {totalDocuments} total document{totalDocuments !== 1 ? 's' : ''}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs 
          value={activeTab} 
          onValueChange={handleTabChange}
          aria-label="Document categories"
        >
          <TabsList className="grid w-full grid-cols-2" role="tablist">
            <TabsTrigger 
              value="correspondence" 
              className="flex items-center gap-2"
              aria-controls="correspondence-panel"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              Correspondence ({correspondenceDocuments.length})
            </TabsTrigger>
            <TabsTrigger 
              value="drafts" 
              className="flex items-center gap-2"
              aria-controls="drafts-panel"
            >
              <FileEdit className="w-4 h-4" aria-hidden="true" />
              Drafts ({draftDocuments.length})
            </TabsTrigger>
          </TabsList>
          
          <TabsContent 
            value="correspondence" 
            className="mt-4"
            id="correspondence-panel"
            role="tabpanel"
            aria-labelledby="correspondence-tab"
          >
            {renderDocumentList(correspondenceDocuments, 'correspondence')}
          </TabsContent>
          
          <TabsContent 
            value="drafts" 
            className="mt-4"
            id="drafts-panel"
            role="tabpanel"
            aria-labelledby="drafts-tab"
          >
            {renderDocumentList(draftDocuments, 'drafts')}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}