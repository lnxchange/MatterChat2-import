
import { supabase } from "@/integrations/supabase/client";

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

export interface MessageThread {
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
    current_capacity?: number | null;
    capacity_last_updated?: string | null;
  };
  unread_count: number;
  // New: include matter_id if present (optional to avoid breaking existing consumers)
  matter_id?: string | null;
}

export class MessageService {
  /**
   * Load all message threads for a user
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
    const { data: profilesData, error: profilesError } = await (supabase
      .from('profiles') as any)
      .select('id, first_name, last_name, practice_name, user_id, current_capacity, capacity_last_updated')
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
            user_id: otherParticipantId,
            current_capacity: undefined,
            capacity_last_updated: undefined,
          },
          unread_count: count || 0,
          matter_id: thread.matter_id ?? null,
        };
      })
    );

    return processedThreads;
  }

  /**
   * Load messages for a specific thread
   */
  static async loadMessages(userId: string, otherParticipantId: string, subject: string): Promise<Message[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${userId},recipient_id.eq.${otherParticipantId}),and(sender_id.eq.${otherParticipantId},recipient_id.eq.${userId})`)
      .eq('subject', subject || '')
      .order('created_at', { ascending: true });

    if (error) throw error;

    // Get participant profiles for message display
    const { data: participantProfiles } = await supabase
      .from('profiles')
      .select('user_id, first_name, last_name, practice_name')
      .in('user_id', [userId, otherParticipantId]);

    const profilesMap = new Map();
    participantProfiles?.forEach(profile => {
      profilesMap.set(profile.user_id, profile);
    });

    // Transform the data to match our Message interface
    const transformedMessages = data?.map(msg => ({
      ...msg,
      sender: {
        first_name: profilesMap.get(msg.sender_id)?.first_name || '',
        last_name: profilesMap.get(msg.sender_id)?.last_name || '',
        practice_name: profilesMap.get(msg.sender_id)?.practice_name || ''
      },
      recipient: {
        first_name: profilesMap.get(msg.recipient_id)?.first_name || '',
        last_name: profilesMap.get(msg.recipient_id)?.last_name || '',
        practice_name: profilesMap.get(msg.recipient_id)?.practice_name || ''
      }
    })) || [];

    return transformedMessages;
  }

  /**
   * Send a new message
   */
  static async sendMessage(senderId: string, recipientId: string, subject: string, content: string) {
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
   * New: Send a message and return the created row (for attachment linking)
   */
  static async sendMessageReturning(senderId: string, recipientId: string, subject: string, content: string) {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: senderId,
        recipient_id: recipientId,
        subject: subject.trim(),
        content: content.trim(),
      })
      .select('*')
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Mark messages as read
   */
  static async markMessagesAsRead(userId: string, senderId: string, subject: string) {
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('recipient_id', userId)
      .eq('sender_id', senderId)
      .eq('subject', subject || '')
      .eq('is_read', false);
  }

  /**
   * Search messages by content
   */
  static async searchMessageContent(userId: string, query: string): Promise<MessageThread[]> {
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

    const participantIds = new Set<string>();
    messageData?.forEach(msg => {
      const otherParticipant = msg.sender_id === userId ? msg.recipient_id : msg.sender_id;
      participantIds.add(otherParticipant);
    });

    const { data: profilesData, error: profilesError } = await supabase
      .from('profiles')
      .select('id, first_name, last_name, practice_name, user_id')
      .in('user_id', Array.from(participantIds));

    if (profilesError) throw profilesError;

    const profilesMap = new Map();
    profilesData?.forEach(profile => {
      profilesMap.set(profile.user_id, profile);
    });

    const threadMap = new Map();
    messageData?.forEach(msg => {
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
   * Get all users for new message composition
   */
  static async getAllUsers(currentUserId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, user_id, first_name, last_name, practice_name')
      .neq('user_id', currentUserId);

    if (error) throw error;
    return data || [];
  }

  /**
   * New: Upload attachments for a message and insert DB rows
   * Note: Files are stored under {messageId}/{originalFileName}. This keeps URLs reconstructible.
   */
  static async uploadMessageAttachments(messageId: string, files: File[], matterId?: string | null) {
    if (!files.length) return;

    for (const file of files) {
      const objectPath = `${messageId}/${file.name}`;
      // Upload to storage
      const { error: uploadError } = await supabase
        .storage
        .from('message-attachments')
        .upload(objectPath, file, {
          upsert: false,
          contentType: file.type || undefined,
        });

      if (uploadError) {
        // Surface the first error
        throw uploadError;
      }

      // Insert attachment row (RLS ensures size/type validation via trigger)
      const { error: insertError } = await supabase
        .from('message_attachments')
        .insert({
          message_id: messageId,
          file_name: file.name,
          mime_type: file.type || null,
          file_size: file.size,
          matter_id: matterId ?? null,
          // If your schema has a folder/object path column, uncomment and adjust:
          // folder_path: `${messageId}/`,
          // storage_object_path: objectPath,
          // bucket: 'message-attachments',
        });

      if (insertError) throw insertError;
    }
  }

  /**
   * New: List attachments for a message
   */
  static async listMessageAttachments(messageId: string) {
    const { data, error } = await supabase
      .from('message_attachments')
      .select('*')
      .eq('message_id', messageId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  /**
   * New: Create a signed URL for a message attachment based on messageId/file_name
   * Assumes storage path is {messageId}/{file_name}
   */
  static async createSignedAttachmentUrl(messageId: string, fileName: string, expiresInSeconds = 600) {
    const { data, error } = await supabase
      .storage
      .from('message-attachments')
      .createSignedUrl(`${messageId}/${fileName}`, expiresInSeconds);

    if (error) throw error;
    return data?.signedUrl;
  }
}
