import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Link } from "react-router-dom";
import { MessageSquare, Send, ArrowLeft, Plus, Search, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import MessageDialog from "@/components/MessageDialog";
import NewMessageDialog from "@/components/NewMessageDialog";
import { MessageService } from "@/services/messageService";
import { AttachmentUploader } from "@/components/attachments/AttachmentUploader";

interface Message {
  id: string;
  sender_id: string;
  recipient_id: string;
  subject: string;
  content: string;
  is_read: boolean;
  created_at: string;
  sender: {
    first_name: string;
    last_name: string;
    practice_name: string;
  };
  recipient: {
    first_name: string;
    last_name: string;
    practice_name: string;
  };
}

interface Thread {
  id: string;
  participant_1_id: string;
  participant_2_id: string;
  subject: string;
  last_activity: string;
  other_participant: {
    first_name: string;
    last_name: string;
    practice_name: string;
    user_id: string;
  };
  unread_count: number;
}

const Messages = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThread, setSelectedThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [userProfileId, setUserProfileId] = useState<string | null>(null);
  const [showNewMessageDialog, setShowNewMessageDialog] = useState(false);
  const [allUsers, setAllUsers] = useState<Array<{id: string, user_id: string, first_name: string, last_name: string, practice_name: string}>>([]);
  const [searchQuery, setSearchQuery] = useState("");
const [filteredThreads, setFilteredThreads] = useState<Thread[]>([]);
  const [composerAttachments, setComposerAttachments] = useState<File[]>([]);

  useEffect(() => {
    // Don't redirect during loading state
    if (loading) return;
    
    if (user === null) {
      navigate("/auth");
      return;
    }
    if (user) {
      getUserProfile();
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user?.id) {
      loadThreads();
      loadAllUsers();
    }
  }, [user?.id]);

  // Filter threads based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredThreads(threads);
      return;
    }

    const filtered = threads.filter(thread => {
      const query = searchQuery.toLowerCase();
      
      // Search by member name
      const memberName = `${thread.other_participant.first_name} ${thread.other_participant.last_name}`.toLowerCase();
      if (memberName.includes(query)) return true;
      
      // Search by practice name
      if (thread.other_participant.practice_name?.toLowerCase().includes(query)) return true;
      
      // Search by subject
      if (thread.subject?.toLowerCase().includes(query)) return true;
      
      return false;
    });
    
    setFilteredThreads(filtered);
  }, [threads, searchQuery]);

  const loadAllUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, user_id, first_name, last_name, practice_name')
        .neq('user_id', user?.id);

      if (error) throw error;
      setAllUsers(data || []);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const getUserProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', user?.id)
        .single();

      if (error) throw error;
      setUserProfileId(data.id);
    } catch (error) {
      console.error('Error getting user profile:', error);
      toast({
        title: "Error",
        description: "Failed to load user profile",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    if (selectedThread) {
      loadMessages(selectedThread.id);
    }
  }, [selectedThread]);

  const loadThreads = async () => {
    if (!user?.id) return;
    
    try {
      // Get all message threads for the current user (using auth user ID)
      const { data: threadsData, error: threadsError } = await supabase
        .from('message_threads')
        .select('*')
        .or(`participant_1_id.eq.${user.id},participant_2_id.eq.${user.id}`)
        .order('last_activity', { ascending: false });

      if (threadsError) throw threadsError;

      if (threadsData) {
        // Get auth user IDs for all participants
        const participantIds = new Set<string>();
        threadsData.forEach(thread => {
          participantIds.add(thread.participant_1_id);
          participantIds.add(thread.participant_2_id);
        });

        // Fetch all profiles for participants (using user_id to match auth users)
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, practice_name, user_id')
          .in('user_id', Array.from(participantIds));

        if (profilesError) throw profilesError;

        // Create a profile lookup map by user_id
        const profilesMap = new Map();
        profilesData?.forEach(profile => {
          profilesMap.set(profile.user_id, profile);
        });

        // Process threads to identify the other participant
        const processedThreads = await Promise.all(
          threadsData.map(async (thread: any) => {
            const otherParticipantId = thread.participant_1_id === user.id 
              ? thread.participant_2_id 
              : thread.participant_1_id;
            
            const otherParticipant = profilesMap.get(otherParticipantId);

            // Count unread messages for this specific thread subject
            const { count } = await supabase
              .from('messages')
              .select('*', { count: 'exact', head: true })
              .eq('recipient_id', user.id)
              .eq('sender_id', otherParticipantId)
              .eq('subject', thread.subject || '')
              .eq('is_read', false);

            return {
              ...thread,
              other_participant: otherParticipant || {
                first_name: 'Unknown',
                last_name: 'User',
                practice_name: '',
                user_id: otherParticipantId
              },
              unread_count: count || 0
            };
          })
        );

        setThreads(processedThreads);
      }
    } catch (error) {
      console.error('Error loading threads:', error);
      toast({
        title: "Error",
        description: "Failed to load message threads",
        variant: "destructive",
      });
    } finally {
      setThreadsLoading(false);
    }
  };

  const loadMessages = async (threadId: string) => {
    try {
      // Get messages between current user and selected thread participant with matching subject
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${user?.id},recipient_id.eq.${selectedThread?.other_participant.user_id}),and(sender_id.eq.${selectedThread?.other_participant.user_id},recipient_id.eq.${user?.id})`)
        .eq('subject', selectedThread?.subject || '')
        .order('created_at', { ascending: true });

      if (error) throw error;

      if (data) {
        // Transform the data to match our Message interface
        const transformedMessages = data.map(msg => ({
          ...msg,
          sender: {
            first_name: msg.sender_id === user?.id ? user?.user_metadata?.first_name || '' : selectedThread?.other_participant.first_name || '',
            last_name: msg.sender_id === user?.id ? user?.user_metadata?.last_name || '' : selectedThread?.other_participant.last_name || '',
            practice_name: msg.sender_id === user?.id ? '' : selectedThread?.other_participant.practice_name || ''
          },
          recipient: {
            first_name: msg.recipient_id === user?.id ? user?.user_metadata?.first_name || '' : selectedThread?.other_participant.first_name || '',
            last_name: msg.recipient_id === user?.id ? user?.user_metadata?.last_name || '' : selectedThread?.other_participant.last_name || '',
            practice_name: msg.recipient_id === user?.id ? '' : selectedThread?.other_participant.practice_name || ''
          }
        }));
        
        setMessages(transformedMessages);
        
        // Mark messages as read for this specific subject thread
        await supabase
          .from('messages')
          .update({ is_read: true })
          .eq('recipient_id', user?.id)
          .eq('sender_id', selectedThread?.other_participant.user_id)
          .eq('subject', selectedThread?.subject || '')
          .eq('is_read', false);

        // Refresh threads to update unread count
        loadThreads();
      }
    } catch (error) {
      console.error('Error loading messages:', error);
      toast({
        title: "Error",
        description: "Failed to load messages",
        variant: "destructive",
      });
    }
  };

  const handleSendMessage = async () => {
    if ((!newMessage.trim() && composerAttachments.length === 0) || !selectedThread || !user?.id) return;

    setSendingMessage(true);
    try {
      const created = await MessageService.sendMessageReturning(
        user.id,
        selectedThread.other_participant.user_id,
        selectedThread.subject || '',
        newMessage.trim()
      );

      if (composerAttachments.length) {
        await MessageService.uploadMessageAttachments(created.id, composerAttachments, null);
      }

      setNewMessage("");
      setComposerAttachments([]);
      loadMessages(selectedThread.id);
      loadThreads();
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 168) { // 7 days
      return date.toLocaleDateString([], { weekday: 'short' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const handleStartNewMessage = async (messageContent: string, subject: string, recipientUserId: string) => {
    if (!messageContent.trim() || !user?.id) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          recipient_id: recipientUserId,
          subject: subject.trim(),
          content: messageContent.trim(),
        });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: "Your message has been sent successfully",
      });

      setShowNewMessageDialog(false);
      loadThreads(); // Refresh threads
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleStartNewMessageWithAttachments = async (
    messageContent: string,
    subject: string,
    recipientUserId: string,
    files: File[]
  ) => {
    if ((!messageContent.trim() && files.length === 0) || !user?.id) return;

    setSendingMessage(true);
    try {
      const created = await MessageService.sendMessageReturning(
        user.id,
        recipientUserId,
        subject.trim(),
        messageContent.trim()
      );

      if (files.length) {
        await MessageService.uploadMessageAttachments(created.id, files, null);
      }

      toast({
        title: "Message Sent",
        description: files.length ? `Sent with ${files.length} attachment(s).` : "Your message has been sent successfully",
      });

      setShowNewMessageDialog(false);
      loadThreads();
    } catch (error) {
      console.error('Error sending message with attachments:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const searchInMessageContent = async (query: string) => {
    if (!user?.id || !query.trim()) return [];
    
    try {
      // Search for messages containing the query in content
      const { data: messageData, error } = await supabase
        .from('messages')
        .select('*, sender_id, recipient_id, subject')
        .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
        .ilike('content', `%${query}%`)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      // Get unique participants from these messages
      const participantIds = new Set<string>();
      messageData?.forEach(msg => {
        const otherParticipant = msg.sender_id === user.id ? msg.recipient_id : msg.sender_id;
        participantIds.add(otherParticipant);
      });

      // Get profiles for these participants
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, practice_name, user_id')
        .in('user_id', Array.from(participantIds));

      if (profilesError) throw profilesError;

      // Create profile lookup
      const profilesMap = new Map();
      profilesData?.forEach(profile => {
        profilesMap.set(profile.user_id, profile);
      });

      // Group messages by participant and subject to create virtual threads
      const threadMap = new Map();
      messageData?.forEach(msg => {
        const otherParticipantId = msg.sender_id === user.id ? msg.recipient_id : msg.sender_id;
        const key = `${otherParticipantId}-${msg.subject || ''}`;
        
        if (!threadMap.has(key)) {
          const otherParticipant = profilesMap.get(otherParticipantId);
          threadMap.set(key, {
            id: `search-${key}`,
            participant_1_id: user.id,
            participant_2_id: otherParticipantId,
            subject: msg.subject || '',
            last_activity: msg.created_at,
            other_participant: otherParticipant || {
              first_name: 'Unknown',
              last_name: 'User',
              practice_name: '',
              user_id: otherParticipantId
            },
            unread_count: 0
          });
        }
      });

      return Array.from(threadMap.values());
    } catch (error) {
      console.error('Error searching message content:', error);
      return [];
    }
  };

  const performSearch = async (query: string) => {
    if (!query.trim()) {
      setFilteredThreads(threads);
      return;
    }

    // First filter existing threads
    const threadResults = threads.filter(thread => {
      const q = query.toLowerCase();
      const memberName = `${thread.other_participant.first_name} ${thread.other_participant.last_name}`.toLowerCase();
      return (
        memberName.includes(q) ||
        thread.other_participant.practice_name?.toLowerCase().includes(q) ||
        thread.subject?.toLowerCase().includes(q)
      );
    });

    // Then search message content
    const contentResults = await searchInMessageContent(query);
    
    // Combine and deduplicate results
    const allResults = [...threadResults];
    contentResults.forEach(contentResult => {
      const exists = allResults.some(existing => 
        existing.other_participant.user_id === contentResult.other_participant.user_id &&
        existing.subject === contentResult.subject
      );
      if (!exists) {
        allResults.push(contentResult);
      }
    });

    setFilteredThreads(allResults);
  };

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8">
        <div className="grid lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
          {/* Threads List */}
          <Card className="lg:col-span-1">
            <CardHeader className="space-y-3">
              {/* Title Row */}
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center">
                  <MessageSquare className="h-5 w-5 mr-2" />
                  Messages
                </CardTitle>
              </div>
              
              {/* Search and Action Row */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search messages, members, subjects..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      performSearch(e.target.value);
                    }}
                    className="pl-10 pr-10"
                  />
                  {searchQuery && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
                      onClick={() => {
                        setSearchQuery("");
                        setFilteredThreads(threads);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowNewMessageDialog(true)}
                  className="shrink-0"
                >
                  <Plus className="h-4 w-4 sm:mr-2" />
                  <span className="hidden sm:inline">New Message</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                {threadsLoading ? (
                  <div className="p-4 text-center text-muted-foreground">
                    Loading conversations...
                  </div>
                ) : filteredThreads.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    {searchQuery ? "No messages found" : "No conversations yet"}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {filteredThreads.map((thread) => (
                      <div
                        key={thread.id}
                        className={`p-4 border-b cursor-pointer hover:bg-accent/50 transition-colors ${
                          selectedThread?.id === thread.id ? 'bg-accent' : ''
                        }`}
                        onClick={() => setSelectedThread(thread)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center space-x-3">
                            <Avatar>
                              <AvatarFallback>
                                {thread.other_participant.first_name?.[0]}
                                {thread.other_participant.last_name?.[0]}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm">
                                {thread.other_participant.first_name} {thread.other_participant.last_name}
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
                              <Badge variant="destructive" className="mt-1 text-xs">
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
            </CardContent>
          </Card>

          {/* Messages */}
          <Card className="lg:col-span-2">
            {selectedThread ? (
              <>
                <CardHeader className="border-b">
                  <div className="flex items-center space-x-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedThread(null)}
                      className="lg:hidden"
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
                
                <CardContent className="p-0 flex flex-col h-[500px]">
                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-4">
                      {messages.map((message) => (
                        <div
                          key={message.id}
                          className={`flex ${message.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                             className={`max-w-[70%] p-3 rounded-lg ${
                               message.sender_id === user?.id
                                 ? 'bg-primary text-primary-foreground'
                                 : 'bg-muted'
                             }`}
                           >
                             <p className="text-sm">{message.content}</p>
                             <p className={`text-xs mt-1 ${
                               message.sender_id === user?.id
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
                  
                   <div className="border-t p-4">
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
                             setComposerAttachments([]);
                           }
                         }}
                         rows={3}
                         className="flex-1"
                       />
                        <div className="flex flex-col space-y-2 items-end">
                         {(newMessage.trim() || composerAttachments.length > 0) && (
                           <Button
                             variant="outline"
                             size="sm"
                             onClick={() => {
                               setNewMessage("");
                               setComposerAttachments([]);
                             }}
                           >
                             Cancel
                           </Button>
                         )}
                         <Button
                           onClick={handleSendMessage}
                           disabled={(!newMessage.trim() && composerAttachments.length === 0) || sendingMessage}
                         >
                           <Send className="h-4 w-4" />
                         </Button>
                       </div>
                     </div>
                      <div className="mt-2 flex items-center justify-between">
                        <AttachmentUploader
                          onFilesSelected={(files) => setComposerAttachments((prev) => [...prev, ...files])}
                          disabled={sendingMessage}
                        />
                        {composerAttachments.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            {composerAttachments.length} attachment{composerAttachments.length > 1 ? "s" : ""} ready to send
                          </div>
                        )}
                      </div>
                   </div>
                </CardContent>
              </>
            ) : (
              <CardContent className="flex items-center justify-center h-[500px]">
                <div className="text-center text-muted-foreground">
                  <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Select a conversation to start messaging</p>
                </div>
              </CardContent>
            )}
          </Card>
        </div>

        {/* New Message Dialog */}
        <NewMessageDialog
          isOpen={showNewMessageDialog}
          onClose={() => setShowNewMessageDialog(false)}
          onSend={handleStartNewMessage}
          onSendWithAttachments={handleStartNewMessageWithAttachments}
          users={allUsers}
          isSending={sendingMessage}
        />
      </div>
    </div>
  );
};

export default Messages;