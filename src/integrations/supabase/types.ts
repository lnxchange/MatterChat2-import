export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      documents: {
        Row: {
          access_permissions: string[] | null
          confidentiality_level:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          created_at: string | null
          document_name: string
          document_status: string | null
          document_type: string | null
          download_count: number | null
          encryption_status: boolean | null
          file_path: string | null
          file_size: number | null
          id: string
          job_id: string
          last_accessed_date: string | null
          retention_period: number | null
          updated_at: string | null
          upload_date: string | null
          uploaded_by: string
          version_number: number | null
        }
        Insert: {
          access_permissions?: string[] | null
          confidentiality_level?:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          created_at?: string | null
          document_name: string
          document_status?: string | null
          document_type?: string | null
          download_count?: number | null
          encryption_status?: boolean | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          job_id: string
          last_accessed_date?: string | null
          retention_period?: number | null
          updated_at?: string | null
          upload_date?: string | null
          uploaded_by: string
          version_number?: number | null
        }
        Update: {
          access_permissions?: string[] | null
          confidentiality_level?:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          created_at?: string | null
          document_name?: string
          document_status?: string | null
          document_type?: string | null
          download_count?: number | null
          encryption_status?: boolean | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          job_id?: string
          last_accessed_date?: string | null
          retention_period?: number | null
          updated_at?: string | null
          upload_date?: string | null
          uploaded_by?: string
          version_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          budget_range_max: number | null
          budget_range_min: number | null
          client_industry: string | null
          client_name_coded: string | null
          communication_preferences: string | null
          confidentiality_level:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          created_at: string | null
          document_requirements: string | null
          estimated_hours: number | null
          id: string
          job_description: string
          job_status: Database["public"]["Enums"]["job_status"] | null
          job_title: string
          location_requirements: string | null
          matter_complexity:
            | Database["public"]["Enums"]["matter_complexity"]
            | null
          matter_type: string | null
          posted_by: string
          posted_date: string | null
          practice_area_required: string
          preferred_start_date: string | null
          required_skills: string[] | null
          special_requirements: string | null
          timeline_deadline: string | null
          updated_at: string | null
          urgency_level: Database["public"]["Enums"]["urgency_level"] | null
        }
        Insert: {
          budget_range_max?: number | null
          budget_range_min?: number | null
          client_industry?: string | null
          client_name_coded?: string | null
          communication_preferences?: string | null
          confidentiality_level?:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          created_at?: string | null
          document_requirements?: string | null
          estimated_hours?: number | null
          id?: string
          job_description: string
          job_status?: Database["public"]["Enums"]["job_status"] | null
          job_title: string
          location_requirements?: string | null
          matter_complexity?:
            | Database["public"]["Enums"]["matter_complexity"]
            | null
          matter_type?: string | null
          posted_by: string
          posted_date?: string | null
          practice_area_required: string
          preferred_start_date?: string | null
          required_skills?: string[] | null
          special_requirements?: string | null
          timeline_deadline?: string | null
          updated_at?: string | null
          urgency_level?: Database["public"]["Enums"]["urgency_level"] | null
        }
        Update: {
          budget_range_max?: number | null
          budget_range_min?: number | null
          client_industry?: string | null
          client_name_coded?: string | null
          communication_preferences?: string | null
          confidentiality_level?:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          created_at?: string | null
          document_requirements?: string | null
          estimated_hours?: number | null
          id?: string
          job_description?: string
          job_status?: Database["public"]["Enums"]["job_status"] | null
          job_title?: string
          location_requirements?: string | null
          matter_complexity?:
            | Database["public"]["Enums"]["matter_complexity"]
            | null
          matter_type?: string | null
          posted_by?: string
          posted_date?: string | null
          practice_area_required?: string
          preferred_start_date?: string | null
          required_skills?: string[] | null
          special_requirements?: string | null
          timeline_deadline?: string | null
          updated_at?: string | null
          urgency_level?: Database["public"]["Enums"]["urgency_level"] | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          abn: string | null
          address: string | null
          collaboration_interest:
            | Database["public"]["Enums"]["collaboration_interest"]
            | null
          created_at: string | null
          email: string
          first_name: string | null
          id: string
          last_contact_date: string | null
          last_name: string | null
          linkedin: string | null
          member_status: Database["public"]["Enums"]["member_status"] | null
          membership_since: string | null
          phone: string | null
          practice_areas: string[] | null
          practice_description: string | null
          practice_name: string | null
          preferred_communication: string | null
          professional_indemnity_details: string | null
          profile_picture: string | null
          rating_score: number | null
          review_count: number | null
          specialization_tags: string[] | null
          time_zone: string | null
          updated_at: string | null
          user_id: string
          verification_status:
            | Database["public"]["Enums"]["verification_status"]
            | null
          website: string | null
        }
        Insert: {
          abn?: string | null
          address?: string | null
          collaboration_interest?:
            | Database["public"]["Enums"]["collaboration_interest"]
            | null
          created_at?: string | null
          email: string
          first_name?: string | null
          id?: string
          last_contact_date?: string | null
          last_name?: string | null
          linkedin?: string | null
          member_status?: Database["public"]["Enums"]["member_status"] | null
          membership_since?: string | null
          phone?: string | null
          practice_areas?: string[] | null
          practice_description?: string | null
          practice_name?: string | null
          preferred_communication?: string | null
          professional_indemnity_details?: string | null
          profile_picture?: string | null
          rating_score?: number | null
          review_count?: number | null
          specialization_tags?: string[] | null
          time_zone?: string | null
          updated_at?: string | null
          user_id: string
          verification_status?:
            | Database["public"]["Enums"]["verification_status"]
            | null
          website?: string | null
        }
        Update: {
          abn?: string | null
          address?: string | null
          collaboration_interest?:
            | Database["public"]["Enums"]["collaboration_interest"]
            | null
          created_at?: string | null
          email?: string
          first_name?: string | null
          id?: string
          last_contact_date?: string | null
          last_name?: string | null
          linkedin?: string | null
          member_status?: Database["public"]["Enums"]["member_status"] | null
          membership_since?: string | null
          phone?: string | null
          practice_areas?: string[] | null
          practice_description?: string | null
          practice_name?: string | null
          preferred_communication?: string | null
          professional_indemnity_details?: string | null
          profile_picture?: string | null
          rating_score?: number | null
          review_count?: number | null
          specialization_tags?: string[] | null
          time_zone?: string | null
          updated_at?: string | null
          user_id?: string
          verification_status?:
            | Database["public"]["Enums"]["verification_status"]
            | null
          website?: string | null
        }
        Relationships: []
      }
      proposals: {
        Row: {
          acceptance_date: string | null
          availability_start_date: string | null
          counter_offer_details: string | null
          created_at: string | null
          id: string
          job_id: string
          negotiation_notes: string | null
          proposal_date: string | null
          proposal_description: string
          proposal_status: Database["public"]["Enums"]["proposal_status"] | null
          proposed_fee: number | null
          proposed_timeline: number | null
          proposing_member_id: string
          questions_clarifications: string | null
          rejection_reason: string | null
          relevant_experience: string | null
          supporting_documents: string[] | null
          team_composition: string | null
          updated_at: string | null
        }
        Insert: {
          acceptance_date?: string | null
          availability_start_date?: string | null
          counter_offer_details?: string | null
          created_at?: string | null
          id?: string
          job_id: string
          negotiation_notes?: string | null
          proposal_date?: string | null
          proposal_description: string
          proposal_status?:
            | Database["public"]["Enums"]["proposal_status"]
            | null
          proposed_fee?: number | null
          proposed_timeline?: number | null
          proposing_member_id: string
          questions_clarifications?: string | null
          rejection_reason?: string | null
          relevant_experience?: string | null
          supporting_documents?: string[] | null
          team_composition?: string | null
          updated_at?: string | null
        }
        Update: {
          acceptance_date?: string | null
          availability_start_date?: string | null
          counter_offer_details?: string | null
          created_at?: string | null
          id?: string
          job_id?: string
          negotiation_notes?: string | null
          proposal_date?: string | null
          proposal_description?: string
          proposal_status?:
            | Database["public"]["Enums"]["proposal_status"]
            | null
          proposed_fee?: number | null
          proposed_timeline?: number | null
          proposing_member_id?: string
          questions_clarifications?: string | null
          rejection_reason?: string | null
          relevant_experience?: string | null
          supporting_documents?: string[] | null
          team_composition?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proposals_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          created_at: string | null
          helpful_votes: number | null
          id: string
          job_id: string
          rating: number | null
          recommendation_status: boolean | null
          response_from_reviewed: string | null
          review_date: string | null
          review_status: string | null
          review_text: string | null
          review_type: string | null
          reviewed_member_id: string
          reviewer_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          helpful_votes?: number | null
          id?: string
          job_id: string
          rating?: number | null
          recommendation_status?: boolean | null
          response_from_reviewed?: string | null
          review_date?: string | null
          review_status?: string | null
          review_text?: string | null
          review_type?: string | null
          reviewed_member_id: string
          reviewer_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          helpful_votes?: number | null
          id?: string
          job_id?: string
          rating?: number | null
          recommendation_status?: boolean | null
          response_from_reviewed?: string | null
          review_date?: string | null
          review_status?: string | null
          review_text?: string | null
          review_type?: string | null
          reviewed_member_id?: string
          reviewer_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      collaboration_interest: "instructing" | "picking_up_work" | "both"
      confidentiality_level: "low" | "medium" | "high" | "strict"
      job_status: "posted" | "in_progress" | "completed" | "cancelled"
      matter_complexity: "simple" | "moderate" | "complex" | "highly_complex"
      member_status: "active" | "inactive" | "pending"
      proposal_status:
        | "submitted"
        | "under_review"
        | "accepted"
        | "rejected"
        | "withdrawn"
      urgency_level: "low" | "medium" | "high" | "urgent"
      verification_status: "verified" | "pending" | "unverified"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      collaboration_interest: ["instructing", "picking_up_work", "both"],
      confidentiality_level: ["low", "medium", "high", "strict"],
      job_status: ["posted", "in_progress", "completed", "cancelled"],
      matter_complexity: ["simple", "moderate", "complex", "highly_complex"],
      member_status: ["active", "inactive", "pending"],
      proposal_status: [
        "submitted",
        "under_review",
        "accepted",
        "rejected",
        "withdrawn",
      ],
      urgency_level: ["low", "medium", "high", "urgent"],
      verification_status: ["verified", "pending", "unverified"],
    },
  },
} as const
