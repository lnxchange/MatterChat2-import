// Centralized React Query keys for consistent caching across the app
// Keep keys flat, deterministic and typed where possible

export const queryKeys = {
  jobs: {
    all: ['jobs'] as const,
    list: (criteria?: unknown) => ['jobs', 'list', criteria ?? {}] as const,
    detail: (jobId: string) => ['jobs', 'detail', jobId] as const,
    invitations: (userId: string) => ['jobs', 'invitations', userId] as const,
    negotiations: (userId: string) => ['jobs', 'negotiations', userId] as const,
    myPostings: (userId: string) => ['jobs', 'my-postings', userId] as const,
  },
  matters: {
    all: ['matters'] as const,
    listForUser: (userId: string) => ['matters', 'for-user', userId] as const,
    detail: (matterId: string) => ['matters', 'detail', matterId] as const,
    documents: (matterId: string, category?: string) => ['matters', 'documents', matterId, category ?? 'all'] as const,
    changes: (matterId: string) => ['matters', 'changes', matterId] as const,
  },
  security: {
    metrics: ['security', 'metrics'] as const,
    alerts: ['security', 'alerts'] as const,
    incidents: ['security', 'incidents'] as const,
  },
  messages: {
    threads: (userId: string) => ['messages', 'threads', userId] as const,
    conversation: (conversationId: string) => ['messages', 'conversation', conversationId] as const,
  },
} as const;

export type AnyQueryKey = ReadonlyArray<unknown>;
