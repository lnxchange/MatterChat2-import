
// Core Message Types
export interface Message {
  id: string;
  sender_id: string;
  recipient_id: string;
  subject: string | null;
  content: string;
  message_type: MessageType;
  is_read: boolean;
  reply_to_id: string | null;
  created_at: string;
  updated_at: string;
}

export type MessageType = 'direct' | 'job_related' | 'system' | 'notification';

// Message Thread Types
export interface MessageThread {
  id: string;
  participant_1_id: string;
  participant_2_id: string;
  subject: string;
  last_message_id: string | null;
  last_activity: string;
  created_at: string;
  updated_at: string;
}

// Message with Relations
export interface MessageWithSender extends Message {
  sender: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
    profile_picture: string | null;
  };
}

export interface MessageWithParticipants extends Message {
  sender: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
    profile_picture: string | null;
  };
  recipient: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
    profile_picture: string | null;
  };
}

// Thread with Relations
export interface ThreadWithParticipant {
  id: string;
  participant_1_id: string;
  participant_2_id: string;
  subject: string;
  last_activity: string;
  other_participant: {
    id: string;
    user_id: string;
    first_name: string;
    last_name: string;
    practice_name: string;
    profile_picture: string | null;
  };
  unread_count: number;
  last_message?: {
    content: string;
    created_at: string;
    sender_id: string;
  };
}

// Message DTOs
export interface SendMessageRequest {
  recipient_id: string;
  subject?: string;
  content: string;
  message_type?: MessageType;
  reply_to_id?: string;
}

export interface CreateThreadRequest {
  participant_id: string;
  subject: string;
  initial_message: string;
}

// Message Search & Filters
export interface MessageFilters {
  thread_id?: string;
  sender_id?: string;
  recipient_id?: string;
  subject?: string;
  message_type?: MessageType[];
  is_read?: boolean;
  date_from?: string;
  date_to?: string;
}

export interface MessageSearchCriteria extends MessageFilters {
  query?: string;
  content_search?: string;
  participant_search?: string;
  sort_by?: 'created_at' | 'subject' | 'sender';
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

// Thread Search Results
export interface ThreadSearchResult extends ThreadWithParticipant {
  matched_messages?: Array<{
    id: string;
    content: string;
    created_at: string;
    highlight?: string;
  }>;
  match_type: 'subject' | 'participant' | 'content';
}

// New: Attachment types for messages
export interface MessageAttachment {
  id: string;
  message_id: string;
  file_name: string;
  mime_type: string | null;
  file_size: number | null;
  matter_id?: string | null;
  created_at: string;
}
