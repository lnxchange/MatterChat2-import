import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface MessageDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (content: string, subject: string) => Promise<void>;
  recipientName: string;
  defaultSubject?: string;
  allowCustomSubject?: boolean;
  isSending: boolean;
}

const MessageDialog = ({ 
  isOpen, 
  onClose, 
  onSend, 
  recipientName, 
  defaultSubject = "",
  allowCustomSubject = true,
  isSending 
}: MessageDialogProps) => {
  const [messageContent, setMessageContent] = useState("");
  const [subject, setSubject] = useState(defaultSubject);

  const handleSend = async () => {
    if (!messageContent.trim()) return;
    
    await onSend(messageContent.trim(), subject.trim());
    setMessageContent("");
    setSubject(defaultSubject);
    onClose();
  };

  const handleClose = () => {
    setMessageContent("");
    setSubject(defaultSubject);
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

          <div className="flex justify-end gap-4">
            <Button
              variant="outline"
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSend}
              disabled={!messageContent.trim() || isSending}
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