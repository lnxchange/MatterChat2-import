import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MatterDocument } from "@/types/domains/document.types";
import { useToast } from "@/hooks/use-toast";

export function useDocumentDownload() {
  const { toast } = useToast();

  const downloadDocument = useCallback(async (doc: MatterDocument) => {
    try {
      // Use folder_path if available, otherwise fall back to file_url for legacy documents
      const filePath = doc.folder_path || doc.file_url;
      
      const { data, error } = await supabase.storage
        .from('matter-documents')
        .createSignedUrl(filePath, 600); // 10 minutes expiry

      if (error) throw error;

      // Create a temporary link and trigger download
      const link = document.createElement('a');
      link.href = data.signedUrl;
      link.download = doc.file_name;
      link.setAttribute('aria-label', `Download ${doc.file_name}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Download started",
        description: `${doc.file_name} is being downloaded.`,
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download failed",
        description: "There was an error downloading the file. Please try again.",
        variant: "destructive",
      });
    }
  }, [toast]);

  return { downloadDocument };
}