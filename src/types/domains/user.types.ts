// Core User Types
export interface User {
  id: string;
  user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  profile_picture: string | null;
  
  // Professional Info
  practice_name: string | null;
  practice_areas: string[] | null;
  practice_description: string | null;
  specialization_tags: string[] | null;
  work_specialties: string | null;
  
  // Personal Info
  about_me: string | null;
  education: string | null;
  achievements: string | null;
  interests: string | null;
  
  // Contact & Location
  address: string | null;
  website: string | null;
  linkedin: string | null;
  time_zone: string | null;
  preferred_communication: string | null;
  
  // Business Info
  abn: string | null;
  
  // System Info
  member_status: MemberStatus;
  verification_status: VerificationStatus;
  collaboration_interest: CollaborationInterest;
  membership_since: string | null;
  last_contact_date: string | null;
  
  // Ratings
  rating_score: number | null;
  review_count: number | null;
  
  // Timestamps
  created_at: string | null;
  updated_at: string | null;
}

// User Status Enums
export type MemberStatus = 'active' | 'inactive' | 'pending';
export type VerificationStatus = 'verified' | 'pending' | 'unverified';
export type CollaborationInterest = 'instructing' | 'picking_up_work' | 'both';

// User DTOs
export interface CreateUserRequest {
  email: string;
  first_name?: string;
  last_name?: string;
  practice_name?: string;
  practice_areas?: string[];
  specialization_tags?: string[];
  phone?: string;
  address?: string;
  collaboration_interest?: CollaborationInterest;
}

export interface UpdateUserRequest extends Partial<User> {
  id: string;
}

// User with Relations
export interface UserWithStats extends User {
  stats: {
    jobs_posted: number;
    jobs_completed: number;
    responses_submitted: number;
    responses_accepted: number;
    average_rating: number;
    total_reviews: number;
  };
}

// User Search & Filters
export interface UserFilters {
  practice_areas?: string[];
  specialization_tags?: string[];
  location?: string;
  collaboration_interest?: CollaborationInterest[];
  member_status?: MemberStatus[];
  verification_status?: VerificationStatus[];
  rating_min?: number;
  experience_level?: string;
}

export interface UserSearchCriteria extends UserFilters {
  query?: string;
  sort_by?: 'name' | 'rating' | 'experience' | 'location';
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

// Public User Profile (for listings)
export interface PublicUserProfile {
  id: string;
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  practice_name: string | null;
  practice_areas: string[] | null;
  specialization_tags: string[] | null;
  about_me: string | null;
  rating_score: number | null;
  review_count: number | null;
  verification_status: VerificationStatus;
  profile_picture: string | null;
}