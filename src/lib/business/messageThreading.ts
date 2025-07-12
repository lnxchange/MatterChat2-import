import { 
  MessageThread, 
  Message, 
  ThreadWithParticipant,
  MessageSearchCriteria,
  ThreadSearchResult 
} from "@/types/domains";

/**
 * Business logic for message threading and organization
 */
export class MessageThreadingEngine {

  /**
   * Create a unique thread key for participants and subject
   */
  static createThreadKey(participant1: string, participant2: string, subject: string): string {
    const sortedParticipants = [participant1, participant2].sort();
    return `${sortedParticipants.join('-')}-${subject || 'general'}`;
  }

  /**
   * Determine if a new thread should be created or existing one used
   */
  static shouldCreateNewThread(
    existingThreads: MessageThread[],
    participant1: string,
    participant2: string,
    subject: string
  ): boolean {
    const threadKey = this.createThreadKey(participant1, participant2, subject);
    
    return !existingThreads.some(thread => {
      const existingKey = this.createThreadKey(
        thread.participant_1_id,
        thread.participant_2_id,
        thread.subject
      );
      return existingKey === threadKey;
    });
  }

  /**
   * Group messages by thread for display
   */
  static groupMessagesByThread(messages: Message[]): Record<string, Message[]> {
    return messages.reduce((groups, message) => {
      const threadKey = this.createThreadKey(
        message.sender_id,
        message.recipient_id,
        message.subject || ''
      );
      
      if (!groups[threadKey]) {
        groups[threadKey] = [];
      }
      groups[threadKey].push(message);
      
      return groups;
    }, {} as Record<string, Message[]>);
  }

  /**
   * Sort threads by priority (unread count, recent activity)
   */
  static sortThreadsByPriority(threads: ThreadWithParticipant[]): ThreadWithParticipant[] {
    return threads.sort((a, b) => {
      // First priority: unread messages
      if (a.unread_count !== b.unread_count) {
        return b.unread_count - a.unread_count;
      }
      
      // Second priority: recent activity
      return new Date(b.last_activity).getTime() - new Date(a.last_activity).getTime();
    });
  }

  /**
   * Calculate thread relevance score for search
   */
  static calculateThreadRelevance(
    thread: ThreadWithParticipant,
    searchQuery: string
  ): number {
    let score = 0;
    const query = searchQuery.toLowerCase();
    
    // Subject match (highest priority)
    if (thread.subject.toLowerCase().includes(query)) {
      score += 100;
    }
    
    // Participant name match
    const participantName = `${thread.other_participant.first_name} ${thread.other_participant.last_name}`.toLowerCase();
    if (participantName.includes(query)) {
      score += 50;
    }
    
    // Practice name match
    if (thread.other_participant.practice_name?.toLowerCase().includes(query)) {
      score += 30;
    }
    
    // Recent activity bonus
    const daysSinceActivity = Math.floor(
      (Date.now() - new Date(thread.last_activity).getTime()) / (1000 * 60 * 60 * 24)
    );
    score += Math.max(0, 10 - daysSinceActivity);
    
    // Unread messages bonus
    score += thread.unread_count * 5;
    
    return score;
  }

  /**
   * Generate thread preview text from last message
   */
  static generateThreadPreview(
    messages: Message[],
    maxLength: number = 100
  ): string {
    if (messages.length === 0) return 'No messages yet';
    
    const lastMessage = messages[messages.length - 1];
    const content = lastMessage.content;
    
    if (content.length <= maxLength) {
      return content;
    }
    
    return content.substring(0, maxLength - 3) + '...';
  }

  /**
   * Detect if thread contains job-related keywords
   */
  static isJobRelatedThread(thread: ThreadWithParticipant, messages: Message[]): boolean {
    const jobKeywords = [
      'job', 'position', 'role', 'opportunity', 'proposal', 'quote',
      'legal', 'case', 'matter', 'brief', 'contract', 'negotiation',
      'rate', 'fee', 'billing', 'hourly', 'fixed price'
    ];
    
    const searchText = [
      thread.subject,
      ...messages.map(m => m.content)
    ].join(' ').toLowerCase();
    
    return jobKeywords.some(keyword => searchText.includes(keyword));
  }

  /**
   * Merge duplicate threads (same participants, similar subjects)
   */
  static identifyDuplicateThreads(threads: ThreadWithParticipant[]): string[][] {
    const duplicateGroups: string[][] = [];
    const processed = new Set<string>();
    
    threads.forEach(thread => {
      if (processed.has(thread.id)) return;
      
      const duplicates = threads.filter(otherThread => {
        if (otherThread.id === thread.id || processed.has(otherThread.id)) {
          return false;
        }
        
        // Same participants
        const sameParticipants = (
          thread.participant_1_id === otherThread.participant_1_id &&
          thread.participant_2_id === otherThread.participant_2_id
        ) || (
          thread.participant_1_id === otherThread.participant_2_id &&
          thread.participant_2_id === otherThread.participant_1_id
        );
        
        // Similar subjects (fuzzy match)
        const subjectSimilarity = this.calculateStringSimilarity(
          thread.subject || '',
          otherThread.subject || ''
        );
        
        return sameParticipants && subjectSimilarity > 0.8;
      });
      
      if (duplicates.length > 0) {
        const group = [thread.id, ...duplicates.map(d => d.id)];
        duplicateGroups.push(group);
        group.forEach(id => processed.add(id));
      }
    });
    
    return duplicateGroups;
  }

  /**
   * Calculate string similarity (Levenshtein distance based)
   */
  private static calculateStringSimilarity(str1: string, str2: string): number {
    const len1 = str1.length;
    const len2 = str2.length;
    
    if (len1 === 0) return len2 === 0 ? 1 : 0;
    if (len2 === 0) return 0;
    
    const matrix: number[][] = Array(len1 + 1).fill(null).map(() => Array(len2 + 1).fill(0));
    
    for (let i = 0; i <= len1; i++) matrix[i][0] = i;
    for (let j = 0; j <= len2; j++) matrix[0][j] = j;
    
    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    
    const distance = matrix[len1][len2];
    const maxLength = Math.max(len1, len2);
    
    return maxLength === 0 ? 1 : (maxLength - distance) / maxLength;
  }
}