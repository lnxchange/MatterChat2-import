import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AttachmentUploader } from "@/components/attachments/AttachmentUploader";

interface User {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  practice_name: string;
}

interface NewMessageDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (messageContent: string, subject: string, recipientUserId: string) => Promise<void>;
  onSendWithAttachments?: (messageContent: string, subject: string, recipientUserId: string, files: File[]) => Promise<void>;
  users: User[];
  isSending: boolean;
}

const NewMessageDialog = ({ 
  isOpen, 
  onClose, 
  onSend, 
  onSendWithAttachments, 
  users,
  isSending 
}: NewMessageDialogProps) => {
  const [messageContent, setMessageContent] = useState("");
  const [subject, setSubject] = useState("");
  const [selectedRecipient, setSelectedRecipient] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);

  const handleSend = async () => {
    if (!messageContent.trim() || !subject.trim() || !selectedRecipient) return;
    
    if (onSendWithAttachments && attachments.length > 0) {
      await onSendWithAttachments(messageContent.trim(), subject.trim(), selectedRecipient, attachments);
    } else {
      await onSend(messageContent.trim(), subject.trim(), selectedRecipient);
    }
    handleClose();
  };

  const handleClose = () => {
    setMessageContent("");
    setSubject("");
    setSelectedRecipient("");
    setAttachments([]);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Message</DialogTitle>
          <DialogDescription>
            Start a new conversation with a member
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="recipient">To</Label>
            <Select value={selectedRecipient} onValueChange={setSelectedRecipient}>
              <SelectTrigger>
                <SelectValue placeholder="Select a recipient..." />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.user_id} value={user.user_id}>
                    <div className="flex flex-col">
                      <span>{user.first_name} {user.last_name}</span>
                      {user.practice_name && (
                        <span className="text-xs text-muted-foreground">{user.practice_name}</span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              placeholder="Enter message subject..."
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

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
            </Button
            ><Button
              onClick={handleSend}
              disabled={!messageContent.trim() || !subject.trim() || !selectedRecipient || isSending}
            >
              {isSending ? "Sending..." : "Send Message"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NewMessageDialog;