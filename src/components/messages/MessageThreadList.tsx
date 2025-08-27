import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { MessageThread } from "@/services/messageService";
import { CapacityIndicator } from "@/components/CapacityIndicator";

interface MessageThreadListProps {
  threads: MessageThread[];
  selectedThread: MessageThread | null;
  threadsLoading: boolean;
  searchQuery: string;
  onThreadSelect: (thread: MessageThread) => void;
  formatDate: (dateString: string) => string;
}

const MessageThreadList = ({
  threads,
  selectedThread,
  threadsLoading,
  searchQuery,
  onThreadSelect,
  formatDate
}: MessageThreadListProps) => {
  return (
    <ScrollArea className="h-[500px]">
      {threadsLoading ? (
        <div className="p-4 text-center text-muted-foreground animate-fade-in">
          Loading conversations...
        </div>
      ) : threads.length === 0 ? (
        <div className="p-4 text-center text-muted-foreground animate-fade-in">
          {searchQuery ? "No messages found" : "No conversations yet"}
        </div>
      ) : (
        <div className="space-y-1">
          {threads.map((thread) => (
            <div
              key={thread.id}
              className={`p-4 border-b cursor-pointer hover:bg-accent/50 transition-all duration-200 hover-scale ${
                selectedThread?.id === thread.id ? 'bg-accent animate-scale-in' : 'animate-fade-in'
              }`}
              onClick={() => onThreadSelect(thread)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <Avatar className="transition-transform duration-200">
                    <AvatarFallback>
                      {thread.other_participant.first_name?.[0]}
                      {thread.other_participant.last_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm flex items-center gap-2 flex-wrap">
                      {thread.other_participant.first_name} {thread.other_participant.last_name}
                      <CapacityIndicator
                        capacity={thread.other_participant.current_capacity}
                        lastUpdated={thread.other_participant.capacity_last_updated}
                      />
                    </p>
                    {thread.subject && (
                      <p className="text-xs text-muted-foreground truncate font-medium">
                        {thread.subject}
                      </p>
                    )}
                    {thread.other_participant.practice_name && (
                      <p className="text-xs text-muted-foreground truncate">
                        {thread.other_participant.practice_name}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">
                    {formatDate(thread.last_activity)}
                  </p>
                  {thread.unread_count > 0 && (
                    <Badge variant="destructive" className="mt-1 text-xs animate-scale-in">
                      {thread.unread_count}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </ScrollArea>
  );
};

export default MessageThreadList;