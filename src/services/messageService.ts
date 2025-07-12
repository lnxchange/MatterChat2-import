import { supabase } from "@/integrations/supabase/client";

export interface MessageThread {
  id: string;
  participant_1_id: string;
  participant_2_id: string;
  subject: string;
  last_activity: string;
  other_participant: {
    id?: string;
    first_name: string;
    last_name: string;
    practice_name: string;
    user_id: string;
  };
  unread_count: number;
}

export interface Message {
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

export interface UserProfile {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  practice_name: string;
}

export class MessageService {
  /**
   * Get user profile by auth user ID
   */
  static async getUserProfile(userId: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, user_id, first_name, last_name, practice_name')
      .eq('user_id', userId)
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Get all users except the current user
   */
  static async getAllUsers(currentUserId: string): Promise<UserProfile[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, user_id, first_name, last_name, practice_name')
      .neq('user_id', currentUserId);

    if (error) throw error;
    return data || [];
  }

  /**
   * Load message threads for a user
   */
  static async loadThreads(userId: string): Promise<MessageThread[]> {
    // Get all message threads for the current user
    const { data: threadsData, error: threadsError } = await supabase
      .from('message_threads')
      .select('*')
      .or(`participant_1_id.eq.${userId},participant_2_id.eq.${userId}`)
      .order('last_activity', { ascending: false });

    if (threadsError) throw threadsError;

    if (!threadsData) return [];

    // Get auth user IDs for all participants
    const participantIds = new Set<string>();
    threadsData.forEach(thread => {
      participantIds.add(thread.participant_1_id);
      participantIds.add(thread.participant_2_id);
    });

    // Fetch all profiles for participants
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
        const otherParticipantId = thread.participant_1_id === userId 
          ? thread.participant_2_id 
          : thread.participant_1_id;
        
        const otherParticipant = profilesMap.get(otherParticipantId);

        // Count unread messages for this specific thread subject
        const { count } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('recipient_id', userId)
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

    return processedThreads;
  }

  /**
   * Load messages for a specific thread
   */
  static async loadMessages(
    userId: string, 
    otherParticipantId: string, 
    subject: string,
    otherParticipant: any
  ): Promise<Message[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${userId},recipient_id.eq.${otherParticipantId}),and(sender_id.eq.${otherParticipantId},recipient_id.eq.${userId})`)
      .eq('subject', subject || '')
      .order('created_at', { ascending: true });

    if (error) throw error;

    if (!data) return [];

    // Transform the data to match our Message interface
    const transformedMessages = data.map(msg => ({
      ...msg,
      sender: {
        first_name: msg.sender_id === userId ? '' : otherParticipant.first_name || '',
        last_name: msg.sender_id === userId ? '' : otherParticipant.last_name || '',
        practice_name: msg.sender_id === userId ? '' : otherParticipant.practice_name || ''
      },
      recipient: {
        first_name: msg.recipient_id === userId ? '' : otherParticipant.first_name || '',
        last_name: msg.recipient_id === userId ? '' : otherParticipant.last_name || '',
        practice_name: msg.recipient_id === userId ? '' : otherParticipant.practice_name || ''
      }
    }));

    return transformedMessages;
  }

  /**
   * Mark messages as read for a specific thread
   */
  static async markMessagesAsRead(
    userId: string, 
    otherParticipantId: string, 
    subject: string
  ): Promise<void> {
    const { error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('recipient_id', userId)
      .eq('sender_id', otherParticipantId)
      .eq('subject', subject || '')
      .eq('is_read', false);

    if (error) throw error;
  }

  /**
   * Send a message
   */
  static async sendMessage(
    senderId: string,
    recipientId: string,
    subject: string,
    content: string
  ): Promise<void> {
    const { error } = await supabase
      .from('messages')
      .insert({
        sender_id: senderId,
        recipient_id: recipientId,
        subject: subject.trim(),
        content: content.trim(),
      });

    if (error) throw error;
  }

  /**
   * Search messages by content
   */
  static async searchInMessageContent(userId: string, query: string): Promise<MessageThread[]> {
    if (!query.trim()) return [];
    
    // Search for messages containing the query in content
    const { data: messageData, error } = await supabase
      .from('messages')
      .select('*, sender_id, recipient_id, subject')
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .ilike('content', `%${query}%`)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    if (!messageData) return [];

    // Get unique participants from these messages
    const participantIds = new Set<string>();
    messageData.forEach(msg => {
      const otherParticipant = msg.sender_id === userId ? msg.recipient_id : msg.sender_id;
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
    messageData.forEach(msg => {
      const otherParticipantId = msg.sender_id === userId ? msg.recipient_id : msg.sender_id;
      const key = `${otherParticipantId}-${msg.subject || ''}`;
      
      if (!threadMap.has(key)) {
        const otherParticipant = profilesMap.get(otherParticipantId);
        threadMap.set(key, {
          id: `search-${key}`,
          participant_1_id: userId,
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
  }

  /**
   * Filter threads by search query
   */
  static filterThreads(threads: MessageThread[], query: string): MessageThread[] {
    if (!query.trim()) return threads;

    const q = query.toLowerCase();
    return threads.filter(thread => {
      const memberName = `${thread.other_participant.first_name} ${thread.other_participant.last_name}`.toLowerCase();
      return (
        memberName.includes(q) ||
        thread.other_participant.practice_name?.toLowerCase().includes(q) ||
        thread.subject?.toLowerCase().includes(q)
      );
    });
  }
}