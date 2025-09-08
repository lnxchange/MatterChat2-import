import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Upload, FileText, Mail, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";

type DocumentCategory = 'correspondence' | 'drafts';

interface MatterDocumentUploadProps {
  matterId: string;
  onUploadSuccess?: () => void;
}

export function MatterDocumentUpload({ matterId, onUploadSuccess }: MatterDocumentUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<DocumentCategory>('correspondence');
  const [isUploading, setIsUploading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [parsingStatus, setParsingStatus] = useState<'pending' | 'parsing' | 'completed' | 'failed' | null>(null);
  const [isEmailFile, setIsEmailFile] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      // Limit file size to 10MB
      if (selectedFile.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select a file smaller than 10MB",
          variant: "destructive",
        });
        return;
      }
      
      // Check if it's an email file
      const isEmail = selectedFile.name.toLowerCase().endsWith('.eml') || 
                     selectedFile.name.toLowerCase().endsWith('.msg');
      setIsEmailFile(isEmail);
      
      // Auto-categorize email files as correspondence
      if (isEmail && category !== 'correspondence') {
        setCategory('correspondence');
      }
      
      setFile(selectedFile);
      setParsingStatus(null);
    }
  };

  const uploadDocument = async () => {
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);
    
    try {
      // Get current user profile
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (profileError) throw profileError;

      setUploadProgress(20);

      // Upload to Supabase Storage with category-based folder structure
      const fileExt = file.name.split('.').pop();
      const timestamp = Date.now();
      const fileName = `${file.name}`;
      const folderPath = `${matterId}/${category}/${timestamp}.${fileExt}`;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('matter-documents')
        .upload(folderPath, file);

      if (uploadError) throw uploadError;
      setUploadProgress(60);

      // Get signed URL for parsing
      const { data: signedUrl, error: urlError } = await supabase.storage
        .from('matter-documents')
        .createSignedUrl(folderPath, 3600); // 1 hour expiry

      if (urlError) throw urlError;

      // Create database record with parsing status
      const { data: documentData, error: dbError } = await supabase
        .from('matter_documents')
        .insert({
          matter_id: matterId,
          uploaded_by_profile_id: profile.id,
          file_name: file.name,
          file_url: fileName,
          folder_path: folderPath,
          file_type: file.type,
          file_size: file.size,
          description: description.trim() || null,
          document_category: category,
          file_mime_type: file.type,
          parsing_status: isEmailFile ? 'pending' : 'completed',
        })
        .select()
        .single();

      if (dbError) throw dbError;
      setUploadProgress(80);

      // If it's an email file, trigger parsing
      if (isEmailFile) {
        setParsingStatus('parsing');
        
        try {
          const { data: parseResult, error: parseError } = await supabase.functions.invoke('email-parser', {
            body: {
              documentId: documentData.id,
              fileUrl: signedUrl.signedUrl,
              fileName: file.name,
              fileSize: file.size,
              matterId: matterId
            }
          });

          if (parseError) throw parseError;
          
          setParsingStatus(parseResult.success ? 'completed' : 'failed');
          
          if (parseResult.success) {
            toast({
              title: "Email document processed",
              description: `Email metadata extracted successfully. Found ${parseResult.metadata?.attachment_count || 0} attachments.`,
            });
          } else {
            toast({
              title: "Email parsing failed",
              description: "Document uploaded but email metadata could not be extracted.",
              variant: "destructive",
            });
          }
        } catch (parseError) {
          console.error("Parsing error:", parseError);
          setParsingStatus('failed');
          toast({
            title: "Email parsing failed",
            description: "Document uploaded but email metadata could not be extracted.",
            variant: "destructive",
          });
        }
      }

      setUploadProgress(100);

      toast({
        title: "Document uploaded",
        description: isEmailFile 
          ? "Email document uploaded and processed successfully."
          : "The document has been successfully uploaded to the matter.",
      });

      // Reset form
      setFile(null);
      setDescription("");
      setCategory('correspondence');
      setIsEmailFile(false);
      setParsingStatus(null);
      setUploadProgress(0);
      setIsOpen(false);
      
      // Refresh the documents list
      queryClient.invalidateQueries({ queryKey: queryKeys.matters.documents(matterId, 'correspondence') });
      queryClient.invalidateQueries({ queryKey: queryKeys.matters.documents(matterId) });
      onUploadSuccess?.();

    } catch (error) {
      console.error("Upload error:", error);
      type UploadError = {
        message?: string;
        error?: { message?: string };
        error_description?: string;
        statusText?: string;
      };
      const err = error as UploadError;
      const detail =
        err?.message ||
        err?.error?.message ||
        err?.error_description ||
        err?.statusText ||
        (typeof err === 'object' ? JSON.stringify(err) : String(err));
      toast({
        title: "Upload failed",
        description: detail?.slice(0, 300) || "Unknown error",
        variant: "destructive",
      });
      setParsingStatus(null);
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <Upload className="w-4 h-4 mr-2" />
          Upload Document
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Upload Matter Document</DialogTitle>
          <DialogDescription>
            Select a file to upload. EML/MSG emails will be parsed and attachments extracted automatically.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="category">Document Category</Label>
            <Select value={category} onValueChange={(value: DocumentCategory) => setCategory(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select document category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="correspondence">Correspondence</SelectItem>
                <SelectItem value="drafts">Drafts</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {category === 'correspondence' 
                ? 'Formal communications, letters, court filings, notices'
                : 'Work-in-progress documents, draft contracts, preliminary research'
              }
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="file">Select File</Label>
            <Input
              id="file"
              type="file"
              onChange={handleFileSelect}
              accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.eml,.msg"
            />
            {file && (
              <div className="space-y-2">
                <div className="flex items-center text-sm text-muted-foreground">
                  {isEmailFile ? (
                    <Mail className="w-4 h-4 mr-2" />
                  ) : (
                    <FileText className="w-4 h-4 mr-2" />
                  )}
                  {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                </div>
                {isEmailFile && (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      Email File
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Email metadata will be automatically extracted
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              placeholder="Brief description of the document..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
            />
          </div>
          
          {/* Progress and Status */}
          {isUploading && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <Progress value={uploadProgress} className="h-2" />
                </div>
                <span className="text-xs text-muted-foreground">{uploadProgress}%</span>
              </div>
              
              {parsingStatus && (
                <div className="flex items-center gap-2 text-sm">
                  {parsingStatus === 'parsing' && (
                    <>
                      <Clock className="w-4 h-4 animate-spin" />
                      <span>Extracting email metadata...</span>
                    </>
                  )}
                  {parsingStatus === 'completed' && (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span className="text-green-600">Email processing completed</span>
                    </>
                  )}
                  {parsingStatus === 'failed' && (
                    <>
                      <AlertCircle className="w-4 h-4 text-orange-600" />
                      <span className="text-orange-600">Email processing failed (file still uploaded)</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isUploading}>
              Cancel
            </Button>
            <Button 
              onClick={uploadDocument} 
              disabled={!file || isUploading}
            >
              {isUploading ? (
                isEmailFile ? "Processing Email..." : "Uploading..."
              ) : "Upload"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}