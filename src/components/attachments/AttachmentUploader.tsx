
import React, { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Paperclip } from "lucide-react";

type AttachmentUploaderProps = {
  onFilesSelected: (files: File[]) => void;
  maxSizeMB?: number;
  acceptMimes?: string[]; // if omitted, a sensible default list (including email types) is used
  disabled?: boolean;
  className?: string;
};

const DEFAULT_ACCEPT = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "text/plain",
  "message/rfc822",
  "application/vnd.ms-outlook",
];

export function AttachmentUploader({
  onFilesSelected,
  maxSizeMB = 25,
  acceptMimes = DEFAULT_ACCEPT,
  disabled,
  className,
}: AttachmentUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePick = () => {
    inputRef.current?.click();
  };

  const validateFiles = (files: File[]) => {
    const accepted = new Set(acceptMimes);
    const tooLarge = files.find((f) => f.size > maxSizeMB * 1024 * 1024);
    if (tooLarge) {
      toast({
        title: "File too large",
        description: `“${tooLarge.name}” exceeds the ${maxSizeMB}MB limit.`,
        variant: "destructive",
      });
      return false;
    }
    const invalidType = files.find((f) => f.type && !accepted.has(f.type));
    if (invalidType) {
      toast({
        title: "Unsupported file type",
        description: `“${invalidType.name}” (${invalidType.type || "unknown"}) is not allowed.`,
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;

    const files = Array.from(list);
    setIsProcessing(true);
    try {
      if (!validateFiles(files)) return;
      onFilesSelected(files);
      // Clear input so the same file can be selected again if needed
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={acceptMimes.join(",")}
        className="hidden"
        onChange={onChange}
        aria-label="Attach files"
      />
      <Button
        type="button"
        variant="secondary"
        onClick={handlePick}
        disabled={disabled || isProcessing}
        aria-label="Attach files"
        title="Attach files"
      >
        {isProcessing ? (
          <>
            <Paperclip aria-hidden="true" />
            Processing...
          </>
        ) : (
          <>
            <Paperclip aria-hidden="true" />
            Attach files
          </>
        )}
      </Button>
    </div>
  );
}

export default AttachmentUploader;
