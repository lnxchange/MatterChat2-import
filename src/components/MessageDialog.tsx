import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AttachmentUploader } from "@/components/attachments/AttachmentUploader";
interface MessageDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (content: string, subject: string) => Promise<void>;
  recipientName: string;
  defaultSubject?: string;
  allowCustomSubject?: boolean;
  isSending: boolean;
  onSendWithAttachments?: (content: string, subject: string, files: File[]) => Promise<void>;
}

const MessageDialog = ({ 
  isOpen, 
  onClose, 
  onSend, 
  onSendWithAttachments,
  recipientName, 
  defaultSubject = "",
  allowCustomSubject = true,
  isSending 
}: MessageDialogProps) => {
  const [messageContent, setMessageContent] = useState("");
  const [subject, setSubject] = useState(defaultSubject);
  const [attachments, setAttachments] = useState<File[]>([]);
  const handleSend = async () => {
    if (!messageContent.trim()) return;
    
    if (onSendWithAttachments && attachments.length > 0) {
      await onSendWithAttachments(messageContent.trim(), subject.trim(), attachments);
    } else {
      await onSend(messageContent.trim(), subject.trim());
    }
    setMessageContent("");
    setSubject(defaultSubject);
    setAttachments([]);
    onClose();
  };

  const handleClose = () => {
    setMessageContent("");
    setSubject(defaultSubject);
    setAttachments([]);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Message {recipientName}</DialogTitle>
          <DialogDescription>
            Send a message about: {subject || "General"}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {allowCustomSubject && (
            <div>
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                placeholder="Enter message subject..."
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          )}

          <div>
            <Label htmlFor="content">Message</Label>
            <Textarea
              id="content"
              rows={4}
              placeholder="Type your message here..."
              value={messageContent}
              onChange={(e) => setMessageContent(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <AttachmentUploader
              onFilesSelected={(files) => setAttachments((prev) => [...prev, ...files])}
              disabled={isSending}
            />
            {attachments.length > 0 && (
              <div className="text-sm text-muted-foreground">
                {attachments.length} attachment{attachments.length > 1 ? "s" : ""} selected
              </div>
            )}
          </div>

          <div className="flex justify-end gap-4">
            <Button
              variant="outline"
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSend}
              disabled={(!messageContent.trim() && attachments.length === 0) || isSending}
            >
              {isSending ? "Sending..." : "Send Message"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MessageDialog;