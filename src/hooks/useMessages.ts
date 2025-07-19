import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MessageService, MessageThread, Message } from "@/services/messageService";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export const useMessages = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<MessageThread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [userProfileId, setUserProfileId] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<Array<{id: string, user_id: string, first_name: string, last_name: string, practice_name: string}>>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredThreads, setFilteredThreads] = useState<MessageThread[]>([]);

  useEffect(() => {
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
    performSearch(searchQuery);
  }, [threads, searchQuery]);

  const getUserProfile = async () => {
    if (!user?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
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

  const loadThreads = async () => {
    if (!user?.id) return;
    
    try {
      setThreadsLoading(true);
      const threadsData = await MessageService.loadThreads(user.id);
      setThreads(threadsData);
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

  const loadAllUsers = async () => {
    if (!user?.id) return;
    
    try {
      const users = await MessageService.getAllUsers(user.id);
      setAllUsers(users);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadMessages = async (thread: MessageThread) => {
    if (!user?.id) return;
    
    try {
      const messagesData = await MessageService.loadMessages(
        user.id, 
        thread.other_participant.user_id, 
        thread.subject
      );
      setMessages(messagesData);
      
      // Mark messages as read
      await MessageService.markMessagesAsRead(
        user.id, 
        thread.other_participant.user_id, 
        thread.subject
      );

      // Refresh threads to update unread count
      loadThreads();
    } catch (error) {
      console.error('Error loading messages:', error);
      toast({
        title: "Error",
        description: "Failed to load messages",
        variant: "destructive",
      });
    }
  };

  const sendMessage = async (content: string) => {
    if (!content.trim() || !selectedThread || !user?.id) return;

    setSendingMessage(true);
    try {
      await MessageService.sendMessage(
        user.id,
        selectedThread.other_participant.user_id,
        selectedThread.subject || '',
        content
      );

      await loadMessages(selectedThread);
      await loadThreads(); // Refresh to update last activity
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

  const startNewMessage = async (messageContent: string, subject: string, recipientUserId: string) => {
    if (!messageContent.trim() || !user?.id) return;

    setSendingMessage(true);
    try {
      await MessageService.sendMessage(user.id, recipientUserId, subject, messageContent);

      toast({
        title: "Message Sent",
        description: "Your message has been sent successfully",
      });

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

    // Then search message content if user is logged in
    if (user?.id) {
      try {
        const contentResults = await MessageService.searchMessageContent(user.id, query);
        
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
      } catch (error) {
        console.error('Error searching message content:', error);
        setFilteredThreads(threadResults);
      }
    } else {
      setFilteredThreads(threadResults);
    }
  };

  return {
    threads,
    selectedThread,
    setSelectedThread,
    messages,
    threadsLoading,
    sendingMessage,
    userProfileId,
    allUsers,
    searchQuery,
    setSearchQuery,
    filteredThreads,
    loadMessages,
    sendMessage,
    startNewMessage,
    formatDate: (dateString: string) => {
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
    }
  };
};