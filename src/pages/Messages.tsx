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
import { MessageSquare, Send, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";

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
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThread, setSelectedThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadThreads();
  }, [user, navigate]);

  useEffect(() => {
    if (selectedThread) {
      loadMessages(selectedThread.id);
    }
  }, [selectedThread]);

  const loadThreads = async () => {
    try {
      // First get all message threads for the current user
      const { data: threadData, error: threadError } = await supabase
        .from('message_threads')
        .select('*')
        .or(`participant_1_id.eq.${user?.id},participant_2_id.eq.${user?.id}`)
        .order('last_activity', { ascending: false });

      if (threadError) throw threadError;

      if (threadData && threadData.length > 0) {
        // For each thread, get the other participant's info
        const processedThreads = await Promise.all(
          threadData.map(async (thread: any) => {
            const otherParticipantId = thread.participant_1_id === user?.id 
              ? thread.participant_2_id 
              : thread.participant_1_id;

            // Try to get profile info, but fallback to mock data if not found
            const { data: profileData } = await supabase
              .from('profiles')
              .select('first_name, last_name, practice_name, user_id')
              .eq('user_id', otherParticipantId)
              .single();

            let otherParticipant;
            if (profileData) {
              otherParticipant = profileData;
            } else {
              // Fallback to mock data for test users
              const mockUsers: { [key: string]: any } = {
                '11111111-1111-1111-1111-111111111111': {
                  first_name: 'Sarah',
                  last_name: 'Wilson',
                  practice_name: 'Wilson & Associates',
                  user_id: '11111111-1111-1111-1111-111111111111'
                },
                '22222222-2222-2222-2222-222222222222': {
                  first_name: 'Michael',
                  last_name: 'Chen',
                  practice_name: 'Chen Legal Services',
                  user_id: '22222222-2222-2222-2222-222222222222'
                },
                '33333333-3333-3333-3333-333333333333': {
                  first_name: 'Emma',
                  last_name: 'Rodriguez',
                  practice_name: 'Rodriguez Criminal Defence',
                  user_id: '33333333-3333-3333-3333-333333333333'
                },
                '44444444-4444-4444-4444-444444444444': {
                  first_name: 'James',
                  last_name: 'Thompson',
                  practice_name: 'Thompson IP Law',
                  user_id: '44444444-4444-4444-4444-444444444444'
                },
                '55555555-5555-5555-5555-555555555555': {
                  first_name: 'Lisa',
                  last_name: 'Parker',
                  practice_name: 'Parker Employment Solutions',
                  user_id: '55555555-5555-5555-5555-555555555555'
                }
              };
              
              otherParticipant = mockUsers[otherParticipantId] || {
                first_name: 'Unknown',
                last_name: 'User',
                practice_name: 'Unknown Practice',
                user_id: otherParticipantId
              };
            }

            // Count unread messages
            const { count } = await supabase
              .from('messages')
              .select('*', { count: 'exact', head: true })
              .eq('recipient_id', user?.id)
              .eq('sender_id', otherParticipantId)
              .eq('is_read', false);

            return {
              ...thread,
              other_participant: otherParticipant,
              unread_count: count || 0
            };
          })
        );

        setThreads(processedThreads);
      } else {
        // No threads found, but check if there are any messages that should create threads
        const { data: messages } = await supabase
          .from('messages')
          .select('*')
          .or(`sender_id.eq.${user?.id},recipient_id.eq.${user?.id}`)
          .order('created_at', { ascending: false });

        if (messages && messages.length > 0) {
          // Create virtual threads from messages
          const threadMap = new Map();
          
          messages.forEach(message => {
            const otherUserId = message.sender_id === user?.id ? message.recipient_id : message.sender_id;
            if (!threadMap.has(otherUserId)) {
              threadMap.set(otherUserId, {
                id: `virtual-${otherUserId}`,
                participant_1_id: user?.id,
                participant_2_id: otherUserId,
                last_activity: message.created_at,
                virtual: true
              });
            }
          });

          const virtualThreads = Array.from(threadMap.values());
          
          const processedThreads = await Promise.all(
            virtualThreads.map(async (thread: any) => {
              const otherParticipantId = thread.participant_2_id;

              // Use mock data for test users
              const mockUsers: { [key: string]: any } = {
                '11111111-1111-1111-1111-111111111111': {
                  first_name: 'Sarah',
                  last_name: 'Wilson',
                  practice_name: 'Wilson & Associates',
                  user_id: '11111111-1111-1111-1111-111111111111'
                },
                '22222222-2222-2222-2222-222222222222': {
                  first_name: 'Michael',
                  last_name: 'Chen',
                  practice_name: 'Chen Legal Services',
                  user_id: '22222222-2222-2222-2222-222222222222'
                },
                '33333333-3333-3333-3333-333333333333': {
                  first_name: 'Emma',
                  last_name: 'Rodriguez',
                  practice_name: 'Rodriguez Criminal Defence',
                  user_id: '33333333-3333-3333-3333-333333333333'
                },
                '44444444-4444-4444-4444-444444444444': {
                  first_name: 'James',
                  last_name: 'Thompson',
                  practice_name: 'Thompson IP Law',
                  user_id: '44444444-4444-4444-4444-444444444444'
                },
                '55555555-5555-5555-5555-555555555555': {
                  first_name: 'Lisa',
                  last_name: 'Parker',
                  practice_name: 'Parker Employment Solutions',
                  user_id: '55555555-5555-5555-5555-555555555555'
                }
              };
              
              const otherParticipant = mockUsers[otherParticipantId] || {
                first_name: 'Unknown',
                last_name: 'User',
                practice_name: 'Unknown Practice',
                user_id: otherParticipantId
              };

              // Count unread messages
              const { count } = await supabase
                .from('messages')
                .select('*', { count: 'exact', head: true })
                .eq('recipient_id', user?.id)
                .eq('sender_id', otherParticipantId)
                .eq('is_read', false);

              return {
                ...thread,
                other_participant: otherParticipant,
                unread_count: count || 0
              };
            })
          );

          setThreads(processedThreads);
        } else {
          setThreads([]);
        }
      }
    } catch (error) {
      console.error('Error loading threads:', error);
      toast({
        title: "Error",
        description: "Failed to load message threads",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (threadId: string) => {
    try {
      // Get messages between current user and selected thread participant
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${user?.id},recipient_id.eq.${selectedThread?.other_participant.user_id}),and(sender_id.eq.${selectedThread?.other_participant.user_id},recipient_id.eq.${user?.id})`)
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
        
        // Mark messages as read
        await supabase
          .from('messages')
          .update({ is_read: true })
          .eq('recipient_id', user?.id)
          .eq('sender_id', selectedThread?.other_participant.user_id)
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
    if (!newMessage.trim() || !selectedThread) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user?.id,
          recipient_id: selectedThread.other_participant.user_id,
          subject: "Reply",
          content: newMessage.trim(),
        });

      if (error) throw error;

      setNewMessage("");
      loadMessages(selectedThread.id);
      loadThreads(); // Refresh to update last activity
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

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
          {/* Threads List */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center">
                <MessageSquare className="h-5 w-5 mr-2" />
                Messages
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                {loading ? (
                  <div className="p-4 text-center text-muted-foreground">
                    Loading conversations...
                  </div>
                ) : threads.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    No conversations yet
                  </div>
                ) : (
                  <div className="space-y-1">
                    {threads.map((thread) => (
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
                      {selectedThread.other_participant.practice_name && (
                        <CardDescription>
                          {selectedThread.other_participant.practice_name}
                        </CardDescription>
                      )}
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
                        }}
                        rows={3}
                        className="flex-1"
                      />
                      <Button
                        onClick={handleSendMessage}
                        disabled={!newMessage.trim() || sendingMessage}
                      >
                        <Send className="h-4 w-4" />
                      </Button>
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
      </div>
    </div>
  );
};

export default Messages;