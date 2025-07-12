import { useState } from "react";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ArrowLeft, Send } from "lucide-react";
import { MessageThread, Message } from "@/services/messageService";

interface MessageConversationProps {
  selectedThread: MessageThread;
  messages: Message[];
  currentUserId?: string;
  onSendReply: (content: string) => Promise<void>;
  onBack: () => void;
  formatDate: (dateString: string) => string;
  isSending?: boolean;
}

const MessageConversation = ({
  selectedThread,
  messages,
  currentUserId,
  onSendReply,
  onBack,
  formatDate,
  isSending = false
}: MessageConversationProps) => {
  const [newMessage, setNewMessage] = useState("");

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    await onSendReply(newMessage.trim());
    setNewMessage("");
  };

  return (
    <>
      <CardHeader className="border-b animate-fade-in">
        <div className="flex items-center space-x-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="lg:hidden hover-scale"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Avatar>
            <AvatarFallback>
              {selectedThread.other_participant.first_name?.[0]}
              {selectedThread.other_participant.last_name?.[0]}
            </AvatarFallback>
          </Avatar>
          <div>
            <CardTitle className="text-lg">
              {selectedThread.other_participant.first_name} {selectedThread.other_participant.last_name}
            </CardTitle>
            <CardDescription>
              {selectedThread.subject && (
                <span className="font-medium">{selectedThread.subject}</span>
              )}
              {selectedThread.other_participant.practice_name && selectedThread.subject && " • "}
              {selectedThread.other_participant.practice_name}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-0 flex flex-col h-[500px] animate-fade-in">
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`flex ${message.sender_id === currentUserId ? 'justify-end' : 'justify-start'} animate-fade-in`}
                style={{ animationDelay: `${index * 0.05}s` }}
              >
                <div
                  className={`max-w-[70%] p-3 rounded-lg transition-all duration-200 hover-scale ${
                    message.sender_id === currentUserId
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted'
                  }`}
                 >
                 <p className="text-sm">{message.content}</p>
                 <p className={`text-xs mt-1 ${
                   message.sender_id === currentUserId
                     ? 'text-primary-foreground/70'
                     : 'text-muted-foreground'
                 }`}>
                   {formatDate(message.created_at)}
                 </p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
        
        <div className="border-t p-4 animate-fade-in">
          <div className="flex space-x-2">
            <Textarea
              placeholder="Type your message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
                if (e.key === 'Escape') {
                  setNewMessage("");
                }
              }}
              rows={3}
              className="flex-1 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
            />
            <div className="flex flex-col space-y-2">
              {newMessage.trim() && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setNewMessage("")}
                  className="hover-scale"
                >
                  Cancel
                </Button>
              )}
              <Button
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || isSending}
                className="hover-scale"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </>
  );
};

export default MessageConversation;