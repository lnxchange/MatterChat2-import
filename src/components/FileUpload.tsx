import React, { useCallback, useState } from 'react';
import { Upload, X, FileText, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { validateFile, logSecurityEvent, type FileValidationResult } from '@/lib/security';
import { toast } from '@/components/ui/use-toast';

interface FileUploadProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  multiple?: boolean;
  accept?: string;
  maxFiles?: number;
  className?: string;
}

export const FileUpload: React.FC<FileUploadProps> = ({
  files,
  onFilesChange,
  multiple = true,
  accept,
  maxFiles,
  className
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [fileValidations, setFileValidations] = useState<Map<string, FileValidationResult>>(new Map());

  const validateAndProcessFiles = useCallback(async (newFiles: File[]) => {
    const validatedFiles: File[] = [];
    const validations = new Map<string, FileValidationResult>();
    
    for (const file of newFiles) {
      const validation = validateFile(file);
      const fileKey = `${file.name}-${file.size}-${file.lastModified}`;
      validations.set(fileKey, validation);
      
      if (!validation.isValid) {
        // Log security events for invalid files
        await logSecurityEvent('file_upload_blocked', {
          filename: file.name,
          size: file.size,
          type: file.type,
          errors: validation.errors
        }, 60);
        
        // Show error toasts
        validation.errors.forEach(error => {
          toast({ title: "File Error", description: `File ${file.name}: ${error}`, variant: "destructive" });
        });
      } else {
        // Show warnings if any
        validation.warnings.forEach(warning => {
          toast({ title: "File Warning", description: `File ${file.name}: ${warning}` });
        });
        
        // Create new file with sanitized name if needed
        if (validation.sanitizedFileName !== file.name) {
          const renamedFile = new File([file], validation.sanitizedFileName, {
            type: file.type,
            lastModified: file.lastModified,
          });
          validatedFiles.push(renamedFile);
        } else {
          validatedFiles.push(file);
        }
        
        // Log successful file validation
        await logSecurityEvent('file_upload_validated', {
          filename: validation.sanitizedFileName,
          original_filename: file.name,
          size: file.size,
          type: file.type
        }, 10);
      }
    }
    
    setFileValidations(validations);
    return validatedFiles;
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    const validatedFiles = await validateAndProcessFiles(droppedFiles);
    
    const combinedFiles = multiple ? [...files, ...validatedFiles] : [validatedFiles[0]].filter(Boolean);
    
    if (maxFiles && combinedFiles.length > maxFiles) {
      toast({ title: "File Limit", description: `Only the first ${maxFiles} files will be kept` });
      onFilesChange(combinedFiles.slice(0, maxFiles));
    } else {
      onFilesChange(combinedFiles);
    }
  }, [files, multiple, maxFiles, onFilesChange, validateAndProcessFiles]);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const validatedFiles = await validateAndProcessFiles(selectedFiles);
    
    const combinedFiles = multiple ? [...files, ...validatedFiles] : [validatedFiles[0]].filter(Boolean);
    
    if (maxFiles && combinedFiles.length > maxFiles) {
      toast({ title: "File Limit", description: `Only the first ${maxFiles} files will be kept` });
      onFilesChange(combinedFiles.slice(0, maxFiles));
    } else {
      onFilesChange(combinedFiles);
    }
    
    // Reset input value to allow selecting the same file again
    e.target.value = '';
  }, [files, multiple, maxFiles, onFilesChange, validateAndProcessFiles]);

  const removeFile = useCallback((index: number) => {
    const newFiles = files.filter((_, i) => i !== index);
    onFilesChange(newFiles);
  }, [files, onFilesChange]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Drag and Drop Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative border-2 border-dashed rounded-lg p-6 transition-all duration-200 cursor-pointer group",
          isDragOver 
            ? "border-primary bg-primary/5 scale-105" 
            : "border-border hover:border-primary/50 hover:bg-primary/2"
        )}
      >
        <input
          type="file"
          multiple={multiple}
          accept={accept}
          onChange={handleFileSelect}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className={cn(
            "p-3 rounded-full transition-colors duration-200",
            isDragOver ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
          )}>
            <Upload className="w-6 h-6" />
          </div>
          
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">
              {isDragOver ? "Drop files here" : "Drag and drop files here"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              or click to browse files
            </p>
          </div>
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">
            Selected files ({files.length})
          </p>
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {files.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center justify-between p-3 bg-muted rounded-lg group animate-fade-in"
              >
                <div className="flex items-center space-x-3 min-w-0 flex-1">
                  <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(file.size)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => removeFile(index)}
                  className="p-1 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors duration-200 flex-shrink-0"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};