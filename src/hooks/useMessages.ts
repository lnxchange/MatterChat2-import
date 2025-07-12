import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { MessageService, MessageThread, Message, UserProfile } from "@/services/messageService";

export const useMessages = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<MessageThread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [userProfileId, setUserProfileId] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  // Load user profile
  useEffect(() => {
    if (!user?.id) return;
    
    const loadUserProfile = async () => {
      try {
        const profile = await MessageService.getUserProfile(user.id);
        if (profile) {
          setUserProfileId(profile.id);
        }
      } catch (error) {
        console.error('Error getting user profile:', error);
        toast({
          title: "Error",
          description: "Failed to load user profile",
          variant: "destructive",
        });
      }
    };

    loadUserProfile();
  }, [user?.id, toast]);

  // Load threads and all users
  useEffect(() => {
    if (!user?.id) return;
    
    const loadData = async () => {
      try {
        const [threadsData, usersData] = await Promise.all([
          MessageService.loadThreads(user.id),
          MessageService.getAllUsers(user.id)
        ]);
        
        setThreads(threadsData);
        setAllUsers(usersData);
      } catch (error) {
        console.error('Error loading data:', error);
        toast({
          title: "Error",
          description: "Failed to load messages",
          variant: "destructive",
        });
      } finally {
        setThreadsLoading(false);
      }
    };

    loadData();
  }, [user?.id, toast]);

  // Load messages for selected thread
  useEffect(() => {
    if (!selectedThread || !user?.id) return;

    const loadThreadMessages = async () => {
      try {
        const messagesData = await MessageService.loadMessages(
          user.id,
          selectedThread.other_participant.user_id,
          selectedThread.subject,
          selectedThread.other_participant
        );
        
        setMessages(messagesData);
        
        // Mark messages as read
        await MessageService.markMessagesAsRead(
          user.id,
          selectedThread.other_participant.user_id,
          selectedThread.subject
        );

        // Refresh threads to update unread count
        refreshThreads();
      } catch (error) {
        console.error('Error loading messages:', error);
        toast({
          title: "Error",
          description: "Failed to load messages",
          variant: "destructive",
        });
      }
    };

    loadThreadMessages();
  }, [selectedThread, user?.id, toast]);

  const refreshThreads = async () => {
    if (!user?.id) return;
    
    try {
      const threadsData = await MessageService.loadThreads(user.id);
      setThreads(threadsData);
    } catch (error) {
      console.error('Error refreshing threads:', error);
    }
  };

  const sendMessage = async (content: string, recipientUserId: string, subject: string) => {
    if (!user?.id || !content.trim()) return;

    try {
      await MessageService.sendMessage(user.id, recipientUserId, subject, content);
      
      toast({
        title: "Message Sent",
        description: "Your message has been sent successfully",
      });

      // Refresh threads and reload messages if in selected thread
      await refreshThreads();
      
      if (selectedThread && selectedThread.other_participant.user_id === recipientUserId && selectedThread.subject === subject) {
        const messagesData = await MessageService.loadMessages(
          user.id,
          recipientUserId,
          subject,
          selectedThread.other_participant
        );
        setMessages(messagesData);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    }
  };

  const sendReplyMessage = async (content: string) => {
    if (!selectedThread || !user?.id) return;
    
    try {
      await MessageService.sendMessage(
        user.id,
        selectedThread.other_participant.user_id,
        selectedThread.subject,
        content
      );

      // Reload messages and refresh threads
      const messagesData = await MessageService.loadMessages(
        user.id,
        selectedThread.other_participant.user_id,
        selectedThread.subject,
        selectedThread.other_participant
      );
      setMessages(messagesData);
      await refreshThreads();
    } catch (error) {
      console.error('Error sending reply:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    }
  };

  const searchMessages = async (query: string): Promise<MessageThread[]> => {
    if (!user?.id) return [];
    
    try {
      // First filter existing threads
      const threadResults = MessageService.filterThreads(threads, query);
      
      // Then search message content
      const contentResults = await MessageService.searchInMessageContent(user.id, query);
      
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

      return allResults;
    } catch (error) {
      console.error('Error searching messages:', error);
      return MessageService.filterThreads(threads, query);
    }
  };

  return {
    // State
    threads,
    selectedThread,
    messages,
    threadsLoading,
    userProfileId,
    allUsers,
    
    // Actions
    setSelectedThread,
    sendMessage,
    sendReplyMessage,
    searchMessages,
    refreshThreads,
  };
};