export interface DashboardSearchResult {
  id: string;
  type: 'invitation' | 'negotiation' | 'posting' | 'matter';
  title: string;
  description?: string;
  context: string; // Additional relevant info
  navigateTo: string; // URL or tab to navigate to
  metadata: unknown; // Entity-specific data
  relevanceScore: number; // Calculated relevance score
  urgency?: string; // For invitations/negotiations that need immediate attention
  matchedFields?: string[]; // Which fields matched the search
  entitySubType?: string; // Additional classification
  lastActivity?: string; // When this entity was last active
}

export interface SearchMetadata {
  totalResults: number;
  searchTime: number; // in milliseconds
  tablesSearched: string[];
  resultCounts: {
    invitations: number;
    negotiations: number;
    postings: number;
    matters: number;
  };
  searchQuery: string;
}

export interface DashboardSearchFilters {
  entityTypes?: ('invitation' | 'negotiation' | 'posting' | 'matter')[];
  urgencyLevels?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface SearchRankingWeights {
  entityTypePriority: {
    invitation: number;
    negotiation: number;
    posting: number;
    matter: number;
  };
  fieldRelevance: {
    title: number;
    description: number;
    practiceArea: number;
    clientName: number;
    posterName: number;
  };
  recencyBoost: number;
  urgencyBoost: number;
}