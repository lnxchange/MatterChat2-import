import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface MessageDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (content: string) => Promise<void>;
  recipientName: string;
  jobTitle: string;
  isSending: boolean;
}

const MessageDialog = ({ 
  isOpen, 
  onClose, 
  onSend, 
  recipientName, 
  jobTitle, 
  isSending 
}: MessageDialogProps) => {
  const [messageContent, setMessageContent] = useState("");

  const handleSend = async () => {
    if (!messageContent.trim()) return;
    
    await onSend(messageContent.trim());
    setMessageContent("");
    onClose();
  };

  const handleClose = () => {
    setMessageContent("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Message {recipientName}</DialogTitle>
          <DialogDescription>
            Subject: {jobTitle}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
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