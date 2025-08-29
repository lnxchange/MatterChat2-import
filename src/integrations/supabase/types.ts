export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          created_at: string
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      automated_responses: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_enabled: boolean
          response_actions: Json
          rule_id: string | null
          rule_name: string
          trigger_conditions: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_enabled?: boolean
          response_actions?: Json
          rule_id?: string | null
          rule_name: string
          trigger_conditions?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_enabled?: boolean
          response_actions?: Json
          rule_id?: string | null
          rule_name?: string
          trigger_conditions?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automated_responses_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "monitoring_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      client_bill_items: {
        Row: {
          amount: number | null
          client_bill_id: string
          created_at: string
          currency: string
          description: string | null
          id: string
          item_type: string
          metadata: Json
          milestone_id: string | null
          quantity: number | null
          timesheet_entry_id: string | null
          unit_amount: number | null
          updated_at: string
        }
        Insert: {
          amount?: number | null
          client_bill_id: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          item_type: string
          metadata?: Json
          milestone_id?: string | null
          quantity?: number | null
          timesheet_entry_id?: string | null
          unit_amount?: number | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          client_bill_id?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          item_type?: string
          metadata?: Json
          milestone_id?: string | null
          quantity?: number | null
          timesheet_entry_id?: string | null
          unit_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_bill_items_client_bill_id_fkey"
            columns: ["client_bill_id"]
            isOneToOne: false
            referencedRelation: "client_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_bill_items_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "matter_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_bill_items_timesheet_entry_id_fkey"
            columns: ["timesheet_entry_id"]
            isOneToOne: false
            referencedRelation: "timesheet_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      client_bills: {
        Row: {
          amount: number
          created_at: string
          currency: string
          due_at: string | null
          id: string
          invoice_number: string | null
          issued_at: string
          job_id: string
          matter_id: string | null
          metadata: Json
          paid_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          due_at?: string | null
          id?: string
          invoice_number?: string | null
          issued_at?: string
          job_id: string
          matter_id?: string | null
          metadata?: Json
          paid_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          due_at?: string | null
          id?: string
          invoice_number?: string | null
          issued_at?: string
          job_id?: string
          matter_id?: string | null
          metadata?: Json
          paid_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversation_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string | null
          created_by_user_id: string | null
          id: string
          metadata: Json | null
          role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string | null
          created_by_user_id?: string | null
          id?: string
          metadata?: Json | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string | null
          created_by_user_id?: string | null
          id?: string
          metadata?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string | null
          created_by_user_id: string
          id: string
          is_archived: boolean | null
          title: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by_user_id: string
          id?: string
          is_archived?: boolean | null
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by_user_id?: string
          id?: string
          is_archived?: boolean | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      document_audit_log: {
        Row: {
          action_type: Database["public"]["Enums"]["document_action_type"]
          details: Json | null
          document_id: string | null
          id: string
          ip_address: unknown | null
          matter_id: string | null
          new_category: Database["public"]["Enums"]["document_category"] | null
          old_category: Database["public"]["Enums"]["document_category"] | null
          performed_at: string | null
          performed_by_user_id: string | null
          user_agent: string | null
        }
        Insert: {
          action_type: Database["public"]["Enums"]["document_action_type"]
          details?: Json | null
          document_id?: string | null
          id?: string
          ip_address?: unknown | null
          matter_id?: string | null
          new_category?: Database["public"]["Enums"]["document_category"] | null
          old_category?: Database["public"]["Enums"]["document_category"] | null
          performed_at?: string | null
          performed_by_user_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action_type?: Database["public"]["Enums"]["document_action_type"]
          details?: Json | null
          document_id?: string | null
          id?: string
          ip_address?: unknown | null
          matter_id?: string | null
          new_category?: Database["public"]["Enums"]["document_category"] | null
          old_category?: Database["public"]["Enums"]["document_category"] | null
          performed_at?: string | null
          performed_by_user_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_audit_log_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "matter_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_audit_log_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_audit_log_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      document_chunks: {
        Row: {
          chunk_embedding: string | null
          chunk_index: number
          chunk_text: string
          created_at: string
          document_id: string
          id: string
        }
        Insert: {
          chunk_embedding?: string | null
          chunk_index: number
          chunk_text: string
          created_at?: string
          document_id: string
          id?: string
        }
        Update: {
          chunk_embedding?: string | null
          chunk_index?: number
          chunk_text?: string
          created_at?: string
          document_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "indexed_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      document_entities: {
        Row: {
          confidence: number | null
          created_at: string
          document_id: string
          entity_type: string
          entity_value: string
          id: string
          position_end: number | null
          position_start: number | null
        }
        Insert: {
          confidence?: number | null
          created_at?: string
          document_id: string
          entity_type: string
          entity_value: string
          id?: string
          position_end?: number | null
          position_start?: number | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          document_id?: string
          entity_type?: string
          entity_value?: string
          id?: string
          position_end?: number | null
          position_start?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "document_entities_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "indexed_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      document_parsing_logs: {
        Row: {
          created_at: string
          document_id: string
          error_details: string | null
          file_size_bytes: number | null
          id: string
          metadata_extracted: Json | null
          parsing_attempt_at: string
          parsing_status: string
          performed_by_profile_id: string | null
          processing_time_ms: number | null
        }
        Insert: {
          created_at?: string
          document_id: string
          error_details?: string | null
          file_size_bytes?: number | null
          id?: string
          metadata_extracted?: Json | null
          parsing_attempt_at?: string
          parsing_status: string
          performed_by_profile_id?: string | null
          processing_time_ms?: number | null
        }
        Update: {
          created_at?: string
          document_id?: string
          error_details?: string | null
          file_size_bytes?: number | null
          id?: string
          metadata_extracted?: Json | null
          parsing_attempt_at?: string
          parsing_status?: string
          performed_by_profile_id?: string | null
          processing_time_ms?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_document_parsing_logs_document"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "matter_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      document_processing_queue: {
        Row: {
          attempts: number | null
          completed_at: string | null
          created_at: string
          document_id: string
          error_message: string | null
          id: string
          max_attempts: number | null
          priority: number | null
          processing_type: string
          started_at: string | null
          status: string | null
        }
        Insert: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string
          document_id: string
          error_message?: string | null
          id?: string
          max_attempts?: number | null
          priority?: number | null
          processing_type: string
          started_at?: string | null
          status?: string | null
        }
        Update: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string
          document_id?: string
          error_message?: string | null
          id?: string
          max_attempts?: number | null
          priority?: number | null
          processing_type?: string
          started_at?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_processing_queue_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "indexed_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          content_embedding: string | null
          content_text: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          processing_error: string | null
          processing_status: string | null
          uploaded_at: string | null
          uploaded_by_user_id: string
        }
        Insert: {
          content_embedding?: string | null
          content_text?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          processing_error?: string | null
          processing_status?: string | null
          uploaded_at?: string | null
          uploaded_by_user_id: string
        }
        Update: {
          content_embedding?: string | null
          content_text?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          processing_error?: string | null
          processing_status?: string | null
          uploaded_at?: string | null
          uploaded_by_user_id?: string
        }
        Relationships: []
      }
      email_processing_events: {
        Row: {
          attachment_count_extracted: number
          compliance_flags: Json
          created_by_user_id: string | null
          document_id: string
          id: string
          matter_id: string | null
          parsing_success: boolean
          privilege_indicators: Json
          processed_at: string
          processing_notes: string | null
          recipient_bcc_count: number
          recipient_cc_count: number
          recipient_to_count: number
        }
        Insert: {
          attachment_count_extracted?: number
          compliance_flags?: Json
          created_by_user_id?: string | null
          document_id: string
          id?: string
          matter_id?: string | null
          parsing_success?: boolean
          privilege_indicators?: Json
          processed_at?: string
          processing_notes?: string | null
          recipient_bcc_count?: number
          recipient_cc_count?: number
          recipient_to_count?: number
        }
        Update: {
          attachment_count_extracted?: number
          compliance_flags?: Json
          created_by_user_id?: string | null
          document_id?: string
          id?: string
          matter_id?: string | null
          parsing_success?: boolean
          privilege_indicators?: Json
          processed_at?: string
          processing_notes?: string | null
          recipient_bcc_count?: number
          recipient_cc_count?: number
          recipient_to_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_epe_document"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "matter_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_epe_matter"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_epe_matter"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      expense_approvals: {
        Row: {
          approval_date: string
          approved_amount: number | null
          approved_by: string | null
          created_at: string
          expense_request_id: string
          id: string
          notes: string | null
          status: string
        }
        Insert: {
          approval_date?: string
          approved_amount?: number | null
          approved_by?: string | null
          created_at?: string
          expense_request_id: string
          id?: string
          notes?: string | null
          status: string
        }
        Update: {
          approval_date?: string
          approved_amount?: number | null
          approved_by?: string | null
          created_at?: string
          expense_request_id?: string
          id?: string
          notes?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_approvals_expense_request_id_fkey"
            columns: ["expense_request_id"]
            isOneToOne: false
            referencedRelation: "expense_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_requests: {
        Row: {
          amount: number
          category: string | null
          created_at: string
          description: string
          expense_type: string
          id: string
          job_id: string | null
          justification: string | null
          matter_id: string | null
          receipt_url: string | null
          request_date: string
          requested_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          category?: string | null
          created_at?: string
          description: string
          expense_type: string
          id?: string
          job_id?: string | null
          justification?: string | null
          matter_id?: string | null
          receipt_url?: string | null
          request_date?: string
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string
          description?: string
          expense_type?: string
          id?: string
          job_id?: string | null
          justification?: string | null
          matter_id?: string | null
          receipt_url?: string | null
          request_date?: string
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_requests_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_requests_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_requests_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      fee_split_rules: {
        Row: {
          beneficiary_profile_id: string | null
          beneficiary_role: string
          cap_amount: number | null
          created_at: string
          fixed_amount: number | null
          id: string
          job_id: string
          notes: string | null
          percentage: number
          updated_at: string
        }
        Insert: {
          beneficiary_profile_id?: string | null
          beneficiary_role?: string
          cap_amount?: number | null
          created_at?: string
          fixed_amount?: number | null
          id?: string
          job_id: string
          notes?: string | null
          percentage: number
          updated_at?: string
        }
        Update: {
          beneficiary_profile_id?: string | null
          beneficiary_role?: string
          cap_amount?: number | null
          created_at?: string
          fixed_amount?: number | null
          id?: string
          job_id?: string
          notes?: string | null
          percentage?: number
          updated_at?: string
        }
        Relationships: []
      }
      incident_timeline: {
        Row: {
          action_details: Json | null
          action_type: string
          created_at: string | null
          description: string
          id: string
          incident_id: string
          performed_by: string | null
        }
        Insert: {
          action_details?: Json | null
          action_type: string
          created_at?: string | null
          description: string
          id?: string
          incident_id: string
          performed_by?: string | null
        }
        Update: {
          action_details?: Json | null
          action_type?: string
          created_at?: string | null
          description?: string
          id?: string
          incident_id?: string
          performed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incident_timeline_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "security_incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      indexed_documents: {
        Row: {
          content_embedding: string | null
          content_text: string | null
          created_at: string
          document_hash: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          last_modified: string | null
          matter_id: string
          processing_error: string | null
          processing_status: string | null
          sharepoint_id: string | null
          sharepoint_url: string | null
          updated_at: string
        }
        Insert: {
          content_embedding?: string | null
          content_text?: string | null
          created_at?: string
          document_hash?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          last_modified?: string | null
          matter_id: string
          processing_error?: string | null
          processing_status?: string | null
          sharepoint_id?: string | null
          sharepoint_url?: string | null
          updated_at?: string
        }
        Update: {
          content_embedding?: string | null
          content_text?: string | null
          created_at?: string
          document_hash?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          last_modified?: string | null
          matter_id?: string
          processing_error?: string | null
          processing_status?: string | null
          sharepoint_id?: string | null
          sharepoint_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      job_distributions: {
        Row: {
          created_at: string
          id: string
          job_id: string
          member_id: string
          responded_at: string | null
          sent_at: string
          updated_at: string
          viewed_at: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          member_id: string
          responded_at?: string | null
          sent_at?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          member_id?: string
          responded_at?: string | null
          sent_at?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_distributions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_documents: {
        Row: {
          description: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          folder_path: string
          id: string
          job_id: string
          migrated_at: string | null
          migrated_to_matter_id: string | null
          uploaded_at: string
          uploaded_by_profile_id: string | null
        }
        Insert: {
          description?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          folder_path: string
          id?: string
          job_id: string
          migrated_at?: string | null
          migrated_to_matter_id?: string | null
          uploaded_at?: string
          uploaded_by_profile_id?: string | null
        }
        Update: {
          description?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          folder_path?: string
          id?: string
          job_id?: string
          migrated_at?: string | null
          migrated_to_matter_id?: string | null
          uploaded_at?: string
          uploaded_by_profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_documents_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_documents_migrated_to_matter_id_fkey"
            columns: ["migrated_to_matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_documents_migrated_to_matter_id_fkey"
            columns: ["migrated_to_matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
          {
            foreignKeyName: "job_documents_uploaded_by_profile_id_fkey"
            columns: ["uploaded_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_expenses: {
        Row: {
          category: string | null
          created_at: string
          description: string
          estimated_amount: number
          expense_type: string
          id: string
          is_required: boolean | null
          job_id: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description: string
          estimated_amount: number
          expense_type: string
          id?: string
          is_required?: boolean | null
          job_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string
          estimated_amount?: number
          expense_type?: string
          id?: string
          is_required?: boolean | null
          job_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_expenses_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_responses: {
        Row: {
          change_summary: string | null
          counter_terms: string | null
          created_at: string | null
          estimated_delivery_date: string | null
          estimated_hours: number | null
          fixed_price_amount: number | null
          id: string
          is_active: boolean | null
          job_id: string | null
          lawyer_id: string | null
          negotiation_round: number | null
          parent_response_id: string | null
          payment_terms: string | null
          payment_type: string | null
          proposed_rate: number | null
          proposed_start_date: string | null
          response_type: string | null
          special_requirements: string | null
          status: string | null
          updated_at: string | null
          was_accepted_as_is: boolean | null
        }
        Insert: {
          change_summary?: string | null
          counter_terms?: string | null
          created_at?: string | null
          estimated_delivery_date?: string | null
          estimated_hours?: number | null
          fixed_price_amount?: number | null
          id?: string
          is_active?: boolean | null
          job_id?: string | null
          lawyer_id?: string | null
          negotiation_round?: number | null
          parent_response_id?: string | null
          payment_terms?: string | null
          payment_type?: string | null
          proposed_rate?: number | null
          proposed_start_date?: string | null
          response_type?: string | null
          special_requirements?: string | null
          status?: string | null
          updated_at?: string | null
          was_accepted_as_is?: boolean | null
        }
        Update: {
          change_summary?: string | null
          counter_terms?: string | null
          created_at?: string | null
          estimated_delivery_date?: string | null
          estimated_hours?: number | null
          fixed_price_amount?: number | null
          id?: string
          is_active?: boolean | null
          job_id?: string | null
          lawyer_id?: string | null
          negotiation_round?: number | null
          parent_response_id?: string | null
          payment_terms?: string | null
          payment_type?: string | null
          proposed_rate?: number | null
          proposed_start_date?: string | null
          response_type?: string | null
          special_requirements?: string | null
          status?: string | null
          updated_at?: string | null
          was_accepted_as_is?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "job_responses_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_responses_parent_response_id_fkey"
            columns: ["parent_response_id"]
            isOneToOne: false
            referencedRelation: "job_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          auto_timeout_hours: number | null
          budget_range_max: number | null
          budget_range_min: number | null
          client_industry: string | null
          client_name_coded: string | null
          client_payment_contingent: boolean
          communication_preferences: string | null
          confidentiality_level:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          contingent_release_days: number
          created_at: string | null
          distribution_method: string | null
          document_requirements: string | null
          estimated_expenses: number | null
          estimated_hours: number | null
          expense_policy: Json | null
          fee_split_enabled: boolean
          fixed_budget: number | null
          hourly_rate: number | null
          hourly_rate_max: number | null
          hourly_rate_min: number | null
          id: string
          invoice_payment_terms: string | null
          job_description: string
          job_scope: string | null
          job_status: Database["public"]["Enums"]["job_status"] | null
          job_title: string
          location_requirements: string | null
          matter_complexity:
            | Database["public"]["Enums"]["matter_complexity"]
            | null
          matter_id: string | null
          matter_type: string | null
          milestone_breakdown_strategy: string | null
          payment_terms: string | null
          payment_type: string | null
          posted_by: string
          posted_date: string | null
          practice_area_required: string
          preferred_start_date: string | null
          release_grace_business_days: number
          required_skills: string[] | null
          special_requirements: string | null
          timeline_deadline: string | null
          timeout_date: string | null
          updated_at: string | null
          upfront_percentage: number | null
          urgency_level: Database["public"]["Enums"]["urgency_level"] | null
        }
        Insert: {
          auto_timeout_hours?: number | null
          budget_range_max?: number | null
          budget_range_min?: number | null
          client_industry?: string | null
          client_name_coded?: string | null
          client_payment_contingent?: boolean
          communication_preferences?: string | null
          confidentiality_level?:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          contingent_release_days?: number
          created_at?: string | null
          distribution_method?: string | null
          document_requirements?: string | null
          estimated_expenses?: number | null
          estimated_hours?: number | null
          expense_policy?: Json | null
          fee_split_enabled?: boolean
          fixed_budget?: number | null
          hourly_rate?: number | null
          hourly_rate_max?: number | null
          hourly_rate_min?: number | null
          id?: string
          invoice_payment_terms?: string | null
          job_description: string
          job_scope?: string | null
          job_status?: Database["public"]["Enums"]["job_status"] | null
          job_title: string
          location_requirements?: string | null
          matter_complexity?:
            | Database["public"]["Enums"]["matter_complexity"]
            | null
          matter_id?: string | null
          matter_type?: string | null
          milestone_breakdown_strategy?: string | null
          payment_terms?: string | null
          payment_type?: string | null
          posted_by: string
          posted_date?: string | null
          practice_area_required: string
          preferred_start_date?: string | null
          release_grace_business_days?: number
          required_skills?: string[] | null
          special_requirements?: string | null
          timeline_deadline?: string | null
          timeout_date?: string | null
          updated_at?: string | null
          upfront_percentage?: number | null
          urgency_level?: Database["public"]["Enums"]["urgency_level"] | null
        }
        Update: {
          auto_timeout_hours?: number | null
          budget_range_max?: number | null
          budget_range_min?: number | null
          client_industry?: string | null
          client_name_coded?: string | null
          client_payment_contingent?: boolean
          communication_preferences?: string | null
          confidentiality_level?:
            | Database["public"]["Enums"]["confidentiality_level"]
            | null
          contingent_release_days?: number
          created_at?: string | null
          distribution_method?: string | null
          document_requirements?: string | null
          estimated_expenses?: number | null
          estimated_hours?: number | null
          expense_policy?: Json | null
          fee_split_enabled?: boolean
          fixed_budget?: number | null
          hourly_rate?: number | null
          hourly_rate_max?: number | null
          hourly_rate_min?: number | null
          id?: string
          invoice_payment_terms?: string | null
          job_description?: string
          job_scope?: string | null
          job_status?: Database["public"]["Enums"]["job_status"] | null
          job_title?: string
          location_requirements?: string | null
          matter_complexity?:
            | Database["public"]["Enums"]["matter_complexity"]
            | null
          matter_id?: string | null
          matter_type?: string | null
          milestone_breakdown_strategy?: string | null
          payment_terms?: string | null
          payment_type?: string | null
          posted_by?: string
          posted_date?: string | null
          practice_area_required?: string
          preferred_start_date?: string | null
          release_grace_business_days?: number
          required_skills?: string[] | null
          special_requirements?: string | null
          timeline_deadline?: string | null
          timeout_date?: string | null
          updated_at?: string | null
          upfront_percentage?: number | null
          urgency_level?: Database["public"]["Enums"]["urgency_level"] | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      lawyer_payouts: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          job_id: string | null
          lawyer_id: string
          matter_id: string | null
          milestone_id: string | null
          notes: string | null
          paid_at: string | null
          release_trigger: string | null
          source_client_bill_id: string | null
          status: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          job_id?: string | null
          lawyer_id: string
          matter_id?: string | null
          milestone_id?: string | null
          notes?: string | null
          paid_at?: string | null
          release_trigger?: string | null
          source_client_bill_id?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          job_id?: string | null
          lawyer_id?: string
          matter_id?: string | null
          milestone_id?: string | null
          notes?: string | null
          paid_at?: string | null
          release_trigger?: string | null
          source_client_bill_id?: string | null
          status?: string
        }
        Relationships: []
      }
      legal_documents: {
        Row: {
          change_notes: string | null
          content_html: string | null
          content_md: string
          created_at: string
          created_by: string | null
          doc_type: Database["public"]["Enums"]["legal_doc_type"]
          effective_at: string
          id: string
          is_draft: boolean
          published_at: string | null
          summary: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: string
        }
        Insert: {
          change_notes?: string | null
          content_html?: string | null
          content_md: string
          created_at?: string
          created_by?: string | null
          doc_type: Database["public"]["Enums"]["legal_doc_type"]
          effective_at?: string
          id?: string
          is_draft?: boolean
          published_at?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version: string
        }
        Update: {
          change_notes?: string | null
          content_html?: string | null
          content_md?: string
          created_at?: string
          created_by?: string | null
          doc_type?: Database["public"]["Enums"]["legal_doc_type"]
          effective_at?: string
          id?: string
          is_draft?: boolean
          published_at?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: string
        }
        Relationships: []
      }
      matter_change_approvals: {
        Row: {
          approver_role: string
          approver_user_id: string
          comments: string | null
          decided_at: string
          decision: string
          id: string
          request_id: string
        }
        Insert: {
          approver_role: string
          approver_user_id: string
          comments?: string | null
          decided_at?: string
          decision: string
          id?: string
          request_id: string
        }
        Update: {
          approver_role?: string
          approver_user_id?: string
          comments?: string | null
          decided_at?: string
          decision?: string
          id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matter_change_approvals_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "matter_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      matter_change_requests: {
        Row: {
          change_payload: Json
          created_at: string
          id: string
          implemented_at: string | null
          implemented_by: string | null
          matter_id: string
          requested_by_user_id: string
          review_notes: string | null
          status: string
          updated_at: string
        }
        Insert: {
          change_payload?: Json
          created_at?: string
          id?: string
          implemented_at?: string | null
          implemented_by?: string | null
          matter_id: string
          requested_by_user_id: string
          review_notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          change_payload?: Json
          created_at?: string
          id?: string
          implemented_at?: string | null
          implemented_by?: string | null
          matter_id?: string
          requested_by_user_id?: string
          review_notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "matter_change_requests_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_change_requests_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      matter_documents: {
        Row: {
          access_level: string | null
          attachment_count: number | null
          created_at: string | null
          description: string | null
          document_category:
            | Database["public"]["Enums"]["document_category"]
            | null
          email_bcc: string | null
          email_cc: string | null
          email_date: string | null
          email_from: string | null
          email_subject: string | null
          email_to: string | null
          file_mime_type: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          folder_path: string | null
          has_attachments: boolean | null
          id: string
          matter_id: string | null
          modified_by_profile_id: string | null
          original_message_id: string | null
          parent_document_id: string | null
          parsing_error_details: string | null
          parsing_status: string | null
          requires_manual_review: boolean | null
          updated_at: string | null
          uploaded_at: string | null
          uploaded_by_profile_id: string | null
        }
        Insert: {
          access_level?: string | null
          attachment_count?: number | null
          created_at?: string | null
          description?: string | null
          document_category?:
            | Database["public"]["Enums"]["document_category"]
            | null
          email_bcc?: string | null
          email_cc?: string | null
          email_date?: string | null
          email_from?: string | null
          email_subject?: string | null
          email_to?: string | null
          file_mime_type?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          folder_path?: string | null
          has_attachments?: boolean | null
          id?: string
          matter_id?: string | null
          modified_by_profile_id?: string | null
          original_message_id?: string | null
          parent_document_id?: string | null
          parsing_error_details?: string | null
          parsing_status?: string | null
          requires_manual_review?: boolean | null
          updated_at?: string | null
          uploaded_at?: string | null
          uploaded_by_profile_id?: string | null
        }
        Update: {
          access_level?: string | null
          attachment_count?: number | null
          created_at?: string | null
          description?: string | null
          document_category?:
            | Database["public"]["Enums"]["document_category"]
            | null
          email_bcc?: string | null
          email_cc?: string | null
          email_date?: string | null
          email_from?: string | null
          email_subject?: string | null
          email_to?: string | null
          file_mime_type?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          folder_path?: string | null
          has_attachments?: boolean | null
          id?: string
          matter_id?: string | null
          modified_by_profile_id?: string | null
          original_message_id?: string | null
          parent_document_id?: string | null
          parsing_error_details?: string | null
          parsing_status?: string | null
          requires_manual_review?: boolean | null
          updated_at?: string | null
          uploaded_at?: string | null
          uploaded_by_profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_matter_documents_parent"
            columns: ["parent_document_id"]
            isOneToOne: false
            referencedRelation: "matter_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_documents_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_documents_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      matter_milestones: {
        Row: {
          amount: number | null
          approval_notes: string | null
          approved_at: string | null
          approved_by: string | null
          assigned_to: string | null
          client_payment_confirmed_at: string | null
          completed_at: string | null
          completed_by: string | null
          completion_notes: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          job_id: string | null
          matter_id: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          amount?: number | null
          approval_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assigned_to?: string | null
          client_payment_confirmed_at?: string | null
          completed_at?: string | null
          completed_by?: string | null
          completion_notes?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          job_id?: string | null
          matter_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number | null
          approval_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assigned_to?: string | null
          client_payment_confirmed_at?: string | null
          completed_at?: string | null
          completed_by?: string | null
          completion_notes?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          job_id?: string | null
          matter_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "matter_milestones_job_fk"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_milestones_matter_fk"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_milestones_matter_fk"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      matter_participants: {
        Row: {
          created_at: string | null
          id: string
          joined_at: string | null
          joined_via_job_id: string | null
          lawyer_profile_id: string | null
          matter_id: string | null
          role: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          joined_at?: string | null
          joined_via_job_id?: string | null
          lawyer_profile_id?: string | null
          matter_id?: string | null
          role?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          joined_at?: string | null
          joined_via_job_id?: string | null
          lawyer_profile_id?: string | null
          matter_id?: string | null
          role?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matter_participants_joined_via_job_id_fkey"
            columns: ["joined_via_job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_participants_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_participants_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      matters: {
        Row: {
          accepted_response_id: string | null
          actual_completion_date: string | null
          billing_type: string | null
          created_at: string | null
          description: string | null
          estimated_completion_date: string | null
          final_amount: number | null
          hourly_rate: number | null
          id: string
          instructing_lawyer_id: string | null
          job_id: string | null
          last_activity_at: string | null
          payment_terms: string | null
          poster_profile_id: string | null
          responding_lawyer_id: string | null
          sow_version: number
          start_date: string | null
          status: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          accepted_response_id?: string | null
          actual_completion_date?: string | null
          billing_type?: string | null
          created_at?: string | null
          description?: string | null
          estimated_completion_date?: string | null
          final_amount?: number | null
          hourly_rate?: number | null
          id?: string
          instructing_lawyer_id?: string | null
          job_id?: string | null
          last_activity_at?: string | null
          payment_terms?: string | null
          poster_profile_id?: string | null
          responding_lawyer_id?: string | null
          sow_version?: number
          start_date?: string | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          accepted_response_id?: string | null
          actual_completion_date?: string | null
          billing_type?: string | null
          created_at?: string | null
          description?: string | null
          estimated_completion_date?: string | null
          final_amount?: number | null
          hourly_rate?: number | null
          id?: string
          instructing_lawyer_id?: string | null
          job_id?: string | null
          last_activity_at?: string | null
          payment_terms?: string | null
          poster_profile_id?: string | null
          responding_lawyer_id?: string | null
          sow_version?: number
          start_date?: string | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matters_accepted_response_id_fkey"
            columns: ["accepted_response_id"]
            isOneToOne: false
            referencedRelation: "job_responses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matters_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      message_attachments: {
        Row: {
          created_at: string
          id: string
          matter_document_id: string
          message_id: string
          original_filename: string
          saved_at: string
          saved_by_profile_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          matter_document_id: string
          message_id: string
          original_filename: string
          saved_at?: string
          saved_by_profile_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          matter_document_id?: string
          message_id?: string
          original_filename?: string
          saved_at?: string
          saved_by_profile_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_message_attachments_document"
            columns: ["matter_document_id"]
            isOneToOne: false
            referencedRelation: "matter_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_message_attachments_message"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_thread_audit: {
        Row: {
          action_type: string
          created_at: string
          details: Json
          id: string
          performed_by_user_id: string | null
          thread_id: string
        }
        Insert: {
          action_type: string
          created_at?: string
          details?: Json
          id?: string
          performed_by_user_id?: string | null
          thread_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          details?: Json
          id?: string
          performed_by_user_id?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_thread_audit_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      message_threads: {
        Row: {
          created_at: string | null
          flagged_duplicate: boolean
          id: string
          last_activity: string | null
          last_message_id: string | null
          matter_id: string | null
          participant_1_id: string
          participant_2_id: string
          subject: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          flagged_duplicate?: boolean
          id?: string
          last_activity?: string | null
          last_message_id?: string | null
          matter_id?: string | null
          participant_1_id: string
          participant_2_id: string
          subject?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          flagged_duplicate?: boolean
          id?: string
          last_activity?: string | null
          last_message_id?: string | null
          matter_id?: string | null
          participant_1_id?: string
          participant_2_id?: string
          subject?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_threads_last_message_id_fkey"
            columns: ["last_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_read: boolean | null
          message_type: string | null
          recipient_id: string
          reply_to_id: string | null
          sender_id: string
          subject: string | null
          updated_at: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message_type?: string | null
          recipient_id: string
          reply_to_id?: string | null
          sender_id: string
          subject?: string | null
          updated_at?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message_type?: string | null
          recipient_id?: string
          reply_to_id?: string | null
          sender_id?: string
          subject?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      mfa_recovery_requests: {
        Row: {
          id: string
          notes: string | null
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          id?: string
          notes?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          id?: string
          notes?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      milestones: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          client_payment_confirmed_at: string | null
          client_payment_confirmed_by: string | null
          completed_at: string | null
          completed_by_profile_id: string | null
          contingent_deadline_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          is_disputed: boolean
          job_id: string
          milestone_type: string | null
          order_index: number
          percentage: number | null
          release_due_at: string | null
          release_trigger: string
          released_at: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          client_payment_confirmed_at?: string | null
          client_payment_confirmed_by?: string | null
          completed_at?: string | null
          completed_by_profile_id?: string | null
          contingent_deadline_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          is_disputed?: boolean
          job_id: string
          milestone_type?: string | null
          order_index?: number
          percentage?: number | null
          release_due_at?: string | null
          release_trigger?: string
          released_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          client_payment_confirmed_at?: string | null
          client_payment_confirmed_by?: string | null
          completed_at?: string | null
          completed_by_profile_id?: string | null
          contingent_deadline_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          is_disputed?: boolean
          job_id?: string
          milestone_type?: string | null
          order_index?: number
          percentage?: number | null
          release_due_at?: string | null
          release_trigger?: string
          released_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestones_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      monitoring_rules: {
        Row: {
          actions: Json
          conditions: Json
          created_at: string | null
          created_by: string | null
          id: string
          is_enabled: boolean | null
          rule_name: string
          rule_type: string
          severity: string
          updated_at: string | null
        }
        Insert: {
          actions: Json
          conditions: Json
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_enabled?: boolean | null
          rule_name: string
          rule_type: string
          severity: string
          updated_at?: string | null
        }
        Update: {
          actions?: Json
          conditions?: Json
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_enabled?: boolean | null
          rule_name?: string
          rule_type?: string
          severity?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      mv_refresh_log: {
        Row: {
          last_refresh: string
          view_name: string
        }
        Insert: {
          last_refresh?: string
          view_name: string
        }
        Update: {
          last_refresh?: string
          view_name?: string
        }
        Relationships: []
      }
      negotiation_changes: {
        Row: {
          change_type: string | null
          created_at: string | null
          field_name: string
          from_response_id: string | null
          id: string
          new_value: string | null
          old_value: string | null
          to_response_id: string
        }
        Insert: {
          change_type?: string | null
          created_at?: string | null
          field_name: string
          from_response_id?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          to_response_id: string
        }
        Update: {
          change_type?: string | null
          created_at?: string | null
          field_name?: string
          from_response_id?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          to_response_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "negotiation_changes_from_response_id_fkey"
            columns: ["from_response_id"]
            isOneToOne: false
            referencedRelation: "job_responses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negotiation_changes_to_response_id_fkey"
            columns: ["to_response_id"]
            isOneToOne: false
            referencedRelation: "job_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      negotiation_threads: {
        Row: {
          created_at: string | null
          current_active_response_id: string | null
          id: string
          job_id: string
          lawyer_id: string
          thread_status: string | null
          updated_at: string | null
          whose_turn: string
        }
        Insert: {
          created_at?: string | null
          current_active_response_id?: string | null
          id?: string
          job_id: string
          lawyer_id: string
          thread_status?: string | null
          updated_at?: string | null
          whose_turn: string
        }
        Update: {
          created_at?: string | null
          current_active_response_id?: string | null
          id?: string
          job_id?: string
          lawyer_id?: string
          thread_status?: string | null
          updated_at?: string | null
          whose_turn?: string
        }
        Relationships: [
          {
            foreignKeyName: "negotiation_threads_current_active_response_id_fkey"
            columns: ["current_active_response_id"]
            isOneToOne: false
            referencedRelation: "job_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          content: string
          created_at: string | null
          id: string
          read_at: string | null
          related_id: string | null
          title: string
          type: string
          user_id: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          read_at?: string | null
          related_id?: string | null
          title: string
          type: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          read_at?: string | null
          related_id?: string | null
          title?: string
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      payment_milestones: {
        Row: {
          amount: number
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          matter_id: string | null
          milestone_type: string | null
          paid_at: string | null
          parent_change_request_id: string | null
          sow_version: number
          status: string | null
          stripe_payment_intent_id: string | null
          updated_at: string | null
        }
        Insert: {
          amount: number
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          matter_id?: string | null
          milestone_type?: string | null
          paid_at?: string | null
          parent_change_request_id?: string | null
          sow_version?: number
          status?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          matter_id?: string | null
          milestone_type?: string | null
          paid_at?: string | null
          parent_change_request_id?: string | null
          sow_version?: number
          status?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_milestones_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_milestones_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
          {
            foreignKeyName: "payment_milestones_parent_change_request_id_fkey"
            columns: ["parent_change_request_id"]
            isOneToOne: false
            referencedRelation: "matter_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_release_requests: {
        Row: {
          created_at: string
          id: string
          job_id: string
          message: string | null
          milestone_id: string
          requested_by: string
          requested_to: string
          responded_at: string | null
          response_message: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          message?: string | null
          milestone_id: string
          requested_by: string
          requested_to: string
          responded_at?: string | null
          response_message?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          message?: string | null
          milestone_id?: string
          requested_by?: string
          requested_to?: string
          responded_at?: string | null
          response_message?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          abn: string | null
          about_me: string | null
          achievements: string | null
          address: string | null
          collaboration_interest:
            | Database["public"]["Enums"]["collaboration_interest"]
            | null
          created_at: string | null
          display_name: string | null
          education: string | null
          email: string | null
          first_name: string | null
          id: string
          interests: string | null
          last_contact_date: string | null
          last_name: string | null
          linkedin: string | null
          member_status: Database["public"]["Enums"]["member_status"]
          membership_since: string | null
          original_profile_picture: string | null
          phone: string | null
          practice_areas: string[] | null
          practice_description: string | null
          practice_name: string | null
          preferred_communication: string | null
          profile_picture: string | null
          rating_score: number | null
          review_count: number | null
          specialization_tags: string[] | null
          time_zone: string | null
          updated_at: string | null
          user_id: string
          verification_status: Database["public"]["Enums"]["verification_status"]
          website: string | null
          work_specialties: string | null
        }
        Insert: {
          abn?: string | null
          about_me?: string | null
          achievements?: string | null
          address?: string | null
          collaboration_interest?:
            | Database["public"]["Enums"]["collaboration_interest"]
            | null
          created_at?: string | null
          display_name?: string | null
          education?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          interests?: string | null
          last_contact_date?: string | null
          last_name?: string | null
          linkedin?: string | null
          member_status?: Database["public"]["Enums"]["member_status"]
          membership_since?: string | null
          original_profile_picture?: string | null
          phone?: string | null
          practice_areas?: string[] | null
          practice_description?: string | null
          practice_name?: string | null
          preferred_communication?: string | null
          profile_picture?: string | null
          rating_score?: number | null
          review_count?: number | null
          specialization_tags?: string[] | null
          time_zone?: string | null
          updated_at?: string | null
          user_id: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          website?: string | null
          work_specialties?: string | null
        }
        Update: {
          abn?: string | null
          about_me?: string | null
          achievements?: string | null
          address?: string | null
          collaboration_interest?:
            | Database["public"]["Enums"]["collaboration_interest"]
            | null
          created_at?: string | null
          display_name?: string | null
          education?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          interests?: string | null
          last_contact_date?: string | null
          last_name?: string | null
          linkedin?: string | null
          member_status?: Database["public"]["Enums"]["member_status"]
          membership_since?: string | null
          original_profile_picture?: string | null
          phone?: string | null
          practice_areas?: string[] | null
          practice_description?: string | null
          practice_name?: string | null
          preferred_communication?: string | null
          profile_picture?: string | null
          rating_score?: number | null
          review_count?: number | null
          specialization_tags?: string[] | null
          time_zone?: string | null
          updated_at?: string | null
          user_id?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          website?: string | null
          work_specialties?: string | null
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
      rate_limits: {
        Row: {
          created_at: string | null
          endpoint: string
          id: string
          identifier: string
          max_requests: number | null
          request_count: number | null
          updated_at: string | null
          window_duration: unknown | null
          window_start: string | null
        }
        Insert: {
          created_at?: string | null
          endpoint: string
          id?: string
          identifier: string
          max_requests?: number | null
          request_count?: number | null
          updated_at?: string | null
          window_duration?: unknown | null
          window_start?: string | null
        }
        Update: {
          created_at?: string | null
          endpoint?: string
          id?: string
          identifier?: string
          max_requests?: number | null
          request_count?: number | null
          updated_at?: string | null
          window_duration?: unknown | null
          window_start?: string | null
        }
        Relationships: []
      }
      retainer_agreements: {
        Row: {
          amount: number
          billing_interval: string
          created_at: string
          currency: string
          ended_at: string | null
          id: string
          matter_id: string
          next_charge_at: string | null
          notes: string | null
          started_at: string
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          billing_interval?: string
          created_at?: string
          currency?: string
          ended_at?: string | null
          id?: string
          matter_id: string
          next_charge_at?: string | null
          notes?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          billing_interval?: string
          created_at?: string
          currency?: string
          ended_at?: string | null
          id?: string
          matter_id?: string
          next_charge_at?: string | null
          notes?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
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
      role_changes: {
        Row: {
          change_reason: string | null
          changed_by: string
          created_at: string | null
          id: string
          new_role: Database["public"]["Enums"]["app_role"]
          old_role: Database["public"]["Enums"]["app_role"] | null
          user_id: string
        }
        Insert: {
          change_reason?: string | null
          changed_by: string
          created_at?: string | null
          id?: string
          new_role: Database["public"]["Enums"]["app_role"]
          old_role?: Database["public"]["Enums"]["app_role"] | null
          user_id: string
        }
        Update: {
          change_reason?: string | null
          changed_by?: string
          created_at?: string | null
          id?: string
          new_role?: Database["public"]["Enums"]["app_role"]
          old_role?: Database["public"]["Enums"]["app_role"] | null
          user_id?: string
        }
        Relationships: []
      }
      security_alerts: {
        Row: {
          alert_details: Json | null
          alert_type: string
          assigned_to: string | null
          created_at: string | null
          description: string | null
          id: string
          resolved_at: string | null
          severity: string
          source_ip: unknown | null
          status: string
          title: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          alert_details?: Json | null
          alert_type: string
          assigned_to?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          resolved_at?: string | null
          severity: string
          source_ip?: unknown | null
          status?: string
          title: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          alert_details?: Json | null
          alert_type?: string
          assigned_to?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          resolved_at?: string | null
          severity?: string
          source_ip?: unknown | null
          status?: string
          title?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_dashboards: {
        Row: {
          created_at: string
          dashboard_config: Json
          dashboard_name: string
          id: string
          is_default: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dashboard_config?: Json
          dashboard_name: string
          id?: string
          is_default?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dashboard_config?: Json
          dashboard_name?: string
          id?: string
          is_default?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      security_incidents: {
        Row: {
          assigned_to: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          incident_details: Json | null
          incident_type: string
          resolved_at: string | null
          severity: string
          status: string
          title: string
          updated_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          incident_details?: Json | null
          incident_type: string
          resolved_at?: string | null
          severity: string
          status?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          incident_details?: Json | null
          incident_type?: string
          resolved_at?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      security_logs: {
        Row: {
          created_at: string | null
          event_details: Json
          event_type: string
          hash_chain: string | null
          id: string
          ip_address: unknown | null
          risk_score: number | null
          session_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          event_details: Json
          event_type: string
          hash_chain?: string | null
          id?: string
          ip_address?: unknown | null
          risk_score?: number | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_details?: Json
          event_type?: string
          hash_chain?: string | null
          id?: string
          ip_address?: unknown | null
          risk_score?: number | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_metrics: {
        Row: {
          id: string
          metric_data: Json | null
          metric_type: string
          metric_value: number
          period_start: string
          period_type: string
          recorded_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          metric_data?: Json | null
          metric_type: string
          metric_value: number
          period_start: string
          period_type: string
          recorded_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          metric_data?: Json | null
          metric_type?: string
          metric_value?: number
          period_start?: string
          period_type?: string
          recorded_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      security_notifications: {
        Row: {
          created_at: string
          id: string
          message_content: string
          notification_type: string
          priority: string
          recipient_info: Json
          related_alert_id: string | null
          related_incident_id: string | null
          sent_at: string | null
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_content: string
          notification_type: string
          priority: string
          recipient_info?: Json
          related_alert_id?: string | null
          related_incident_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message_content?: string
          notification_type?: string
          priority?: string
          recipient_info?: Json
          related_alert_id?: string | null
          related_incident_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "security_notifications_related_alert_id_fkey"
            columns: ["related_alert_id"]
            isOneToOne: false
            referencedRelation: "security_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_notifications_related_incident_id_fkey"
            columns: ["related_incident_id"]
            isOneToOne: false
            referencedRelation: "security_incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      sharepoint_credentials: {
        Row: {
          access_token_encrypted: string
          client_id: string
          created_at: string
          created_by_profile_id: string | null
          id: string
          matter_id: string
          refresh_token_encrypted: string
          scope: string
          tenant_id: string
          token_expires_at: string
          updated_at: string
        }
        Insert: {
          access_token_encrypted: string
          client_id: string
          created_at?: string
          created_by_profile_id?: string | null
          id?: string
          matter_id: string
          refresh_token_encrypted: string
          scope?: string
          tenant_id: string
          token_expires_at: string
          updated_at?: string
        }
        Update: {
          access_token_encrypted?: string
          client_id?: string
          created_at?: string
          created_by_profile_id?: string | null
          id?: string
          matter_id?: string
          refresh_token_encrypted?: string
          scope?: string
          tenant_id?: string
          token_expires_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_sharepoint_credentials_matter"
            columns: ["matter_id"]
            isOneToOne: true
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_sharepoint_credentials_matter"
            columns: ["matter_id"]
            isOneToOne: true
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      sharepoint_sites: {
        Row: {
          created_at: string
          created_by_profile_id: string | null
          document_library_name: string | null
          id: string
          last_sync_at: string | null
          matter_id: string
          site_name: string
          site_url: string
          sync_enabled: boolean
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by_profile_id?: string | null
          document_library_name?: string | null
          id?: string
          last_sync_at?: string | null
          matter_id: string
          site_name: string
          site_url: string
          sync_enabled?: boolean
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_profile_id?: string | null
          document_library_name?: string | null
          id?: string
          last_sync_at?: string | null
          matter_id?: string
          site_name?: string
          site_url?: string
          sync_enabled?: boolean
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_sharepoint_sites_matter"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_sharepoint_sites_matter"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      sharepoint_sync_logs: {
        Row: {
          completed_at: string | null
          documents_added: number | null
          documents_failed: number | null
          documents_processed: number | null
          documents_updated: number | null
          error_details: Json | null
          id: string
          initiated_by_profile_id: string | null
          site_id: string
          started_at: string
          status: string
          sync_cursor: string | null
          sync_type: string
        }
        Insert: {
          completed_at?: string | null
          documents_added?: number | null
          documents_failed?: number | null
          documents_processed?: number | null
          documents_updated?: number | null
          error_details?: Json | null
          id?: string
          initiated_by_profile_id?: string | null
          site_id: string
          started_at?: string
          status: string
          sync_cursor?: string | null
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          documents_added?: number | null
          documents_failed?: number | null
          documents_processed?: number | null
          documents_updated?: number | null
          error_details?: Json | null
          id?: string
          initiated_by_profile_id?: string | null
          site_id?: string
          started_at?: string
          status?: string
          sync_cursor?: string | null
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_sharepoint_sync_logs_site"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sharepoint_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      sharepoint_webhooks: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          last_notification_at: string | null
          notification_url: string
          resource_path: string
          site_id: string
          status: string
          subscription_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          last_notification_at?: string | null
          notification_url: string
          resource_path: string
          site_id: string
          status?: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          last_notification_at?: string | null
          notification_url?: string
          resource_path?: string
          site_id?: string
          status?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_sharepoint_webhooks_site"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sharepoint_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      threat_detections: {
        Row: {
          alert_id: string | null
          confidence_score: number | null
          detected_at: string
          detection_data: Json
          id: string
          pattern_id: string | null
          processed_at: string | null
          risk_level: string | null
          source_ip: unknown | null
          status: string
          user_id: string | null
        }
        Insert: {
          alert_id?: string | null
          confidence_score?: number | null
          detected_at?: string
          detection_data?: Json
          id?: string
          pattern_id?: string | null
          processed_at?: string | null
          risk_level?: string | null
          source_ip?: unknown | null
          status?: string
          user_id?: string | null
        }
        Update: {
          alert_id?: string | null
          confidence_score?: number | null
          detected_at?: string
          detection_data?: Json
          id?: string
          pattern_id?: string | null
          processed_at?: string | null
          risk_level?: string | null
          source_ip?: unknown | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "threat_detections_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "security_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "threat_detections_pattern_id_fkey"
            columns: ["pattern_id"]
            isOneToOne: false
            referencedRelation: "threat_patterns"
            referencedColumns: ["id"]
          },
        ]
      }
      threat_patterns: {
        Row: {
          created_at: string
          created_by: string | null
          detection_count: number
          id: string
          is_active: boolean
          last_detected_at: string | null
          pattern_config: Json
          pattern_name: string
          pattern_type: string
          severity: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          detection_count?: number
          id?: string
          is_active?: boolean
          last_detected_at?: string | null
          pattern_config?: Json
          pattern_name: string
          pattern_type: string
          severity: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detection_count?: number
          id?: string
          is_active?: boolean
          last_detected_at?: string | null
          pattern_config?: Json
          pattern_name?: string
          pattern_type?: string
          severity?: string
          updated_at?: string
        }
        Relationships: []
      }
      time_entries: {
        Row: {
          approved: boolean | null
          created_at: string | null
          date: string
          description: string
          hourly_rate: number
          hours: number
          id: string
          lawyer_id: string | null
          matter_id: string | null
          updated_at: string | null
        }
        Insert: {
          approved?: boolean | null
          created_at?: string | null
          date: string
          description: string
          hourly_rate: number
          hours: number
          id?: string
          lawyer_id?: string | null
          matter_id?: string | null
          updated_at?: string | null
        }
        Update: {
          approved?: boolean | null
          created_at?: string | null
          date?: string
          description?: string
          hourly_rate?: number
          hours?: number
          id?: string
          lawyer_id?: string | null
          matter_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      timesheet_entries: {
        Row: {
          amount: number
          approved_amount: number | null
          approved_at: string | null
          approved_by: string | null
          approved_rate: number | null
          created_at: string
          created_by: string
          description: string | null
          entry_date: string
          hours: number
          id: string
          job_id: string | null
          matter_id: string
          rate: number | null
          status: string
          timesheet_id: string
          updated_at: string
        }
        Insert: {
          amount?: number
          approved_amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          approved_rate?: number | null
          created_at?: string
          created_by: string
          description?: string | null
          entry_date: string
          hours: number
          id?: string
          job_id?: string | null
          matter_id: string
          rate?: number | null
          status?: string
          timesheet_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          approved_rate?: number | null
          created_at?: string
          created_by?: string
          description?: string | null
          entry_date?: string
          hours?: number
          id?: string
          job_id?: string | null
          matter_id?: string
          rate?: number | null
          status?: string
          timesheet_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_entries_job_fk"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_matter_fk"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_matter_fk"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
          {
            foreignKeyName: "timesheet_entries_timesheet_fk"
            columns: ["timesheet_id"]
            isOneToOne: false
            referencedRelation: "timesheets"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheets: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          client_payment_confirmed_at: string | null
          created_at: string
          id: string
          job_id: string | null
          matter_id: string
          notes: string | null
          period_end: string
          period_start: string
          status: string
          submitted_at: string | null
          total_amount: number
          total_hours: number
          updated_at: string
          user_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          client_payment_confirmed_at?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          matter_id: string
          notes?: string | null
          period_end: string
          period_start: string
          status?: string
          submitted_at?: string | null
          total_amount?: number
          total_hours?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          client_payment_confirmed_at?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          matter_id?: string
          notes?: string | null
          period_end?: string
          period_start?: string
          status?: string
          submitted_at?: string | null
          total_amount?: number
          total_hours?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheets_job_fk"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_matter_fk"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_matter_fk"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "user_accessible_matters"
            referencedColumns: ["matter_id"]
          },
        ]
      }
      user_legal_acceptances: {
        Row: {
          accepted_at: string
          accepted_version: string
          created_at: string
          doc_type: Database["public"]["Enums"]["legal_doc_type"]
          document_id: string
          id: string
          ip_address: unknown | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          accepted_at?: string
          accepted_version: string
          created_at?: string
          doc_type: Database["public"]["Enums"]["legal_doc_type"]
          document_id: string
          id?: string
          ip_address?: unknown | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          accepted_version?: string
          created_at?: string
          doc_type?: Database["public"]["Enums"]["legal_doc_type"]
          document_id?: string
          id?: string
          ip_address?: unknown | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_legal_acceptances_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      user_mfa: {
        Row: {
          created_at: string | null
          id: string
          is_verified: boolean | null
          last_used_at: string | null
          secret_key: string
          user_id: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_verified?: boolean | null
          last_used_at?: string | null
          secret_key: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_verified?: boolean | null
          last_used_at?: string | null
          secret_key?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      user_notification_settings: {
        Row: {
          created_at: string
          email_notifications: boolean
          job_alerts: boolean
          marketing_emails: boolean
          message_notifications: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email_notifications?: boolean
          job_alerts?: boolean
          marketing_emails?: boolean
          message_notifications?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_notifications?: boolean
          job_alerts?: boolean
          marketing_emails?: boolean
          message_notifications?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string | null
          device_info: Json
          expires_at: string | null
          id: string
          ip_address: unknown | null
          is_active: boolean | null
          last_active_at: string
          last_activity: string | null
          mfa_verified: boolean | null
          revoked_at: string | null
          revoked_by: string | null
          session_label: string | null
          session_token: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_info?: Json
          expires_at?: string | null
          id?: string
          ip_address?: unknown | null
          is_active?: boolean | null
          last_active_at?: string
          last_activity?: string | null
          mfa_verified?: boolean | null
          revoked_at?: string | null
          revoked_by?: string | null
          session_label?: string | null
          session_token: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_info?: Json
          expires_at?: string | null
          id?: string
          ip_address?: unknown | null
          is_active?: boolean | null
          last_active_at?: string
          last_activity?: string | null
          mfa_verified?: boolean | null
          revoked_at?: string | null
          revoked_by?: string | null
          session_label?: string | null
          session_token?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      admin_flagged_duplicates: {
        Row: {
          duplicate_count: number | null
          latest_activity: string | null
          normalized_subject: string | null
          p1: string | null
          p2: string | null
          thread_ids: string[] | null
        }
        Relationships: []
      }
      user_accessible_matters: {
        Row: {
          matter_id: string | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_job_as_is: {
        Args: { p_job_id: string; p_lawyer_profile_id: string }
        Returns: string
      }
      analyze_security_trends: {
        Args: { p_period_hours?: number }
        Returns: {
          change_percentage: number
          current_value: number
          metric_name: string
          previous_value: number
          trend_direction: string
        }[]
      }
      auto_cancel_expired_jobs: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      backfill_message_thread_matter_links: {
        Args: { p_limit?: number }
        Returns: number
      }
      calculate_security_metrics: {
        Args: { p_period_type?: string; p_start_time?: string }
        Returns: undefined
      }
      cleanup_old_security_metrics: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_rate_limits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      convert_profile_id_to_auth_id: {
        Args: { input_id: string }
        Returns: string
      }
      create_incident_timeline_entry: {
        Args: {
          p_action_details?: Json
          p_action_type: string
          p_description: string
          p_incident_id: string
        }
        Returns: string
      }
      escalate_alert_to_incident: {
        Args: {
          p_alert_id: string
          p_incident_description?: string
          p_incident_title?: string
        }
        Returns: string
      }
      extract_legal_entities: {
        Args: { document_text: string }
        Returns: Json
      }
      finalize_job_acceptance: {
        Args: { p_response_id: string }
        Returns: string
      }
      get_admin_flagged_duplicates: {
        Args: Record<PropertyKey, never>
        Returns: {
          duplicate_count: number | null
          latest_activity: string | null
          normalized_subject: string | null
          p1: string | null
          p2: string | null
          thread_ids: string[] | null
        }[]
      }
      get_current_legal_document: {
        Args: {
          p_as_of?: string
          p_doc_type: Database["public"]["Enums"]["legal_doc_type"]
        }
        Returns: {
          change_notes: string | null
          content_html: string | null
          content_md: string
          created_at: string
          created_by: string | null
          doc_type: Database["public"]["Enums"]["legal_doc_type"]
          effective_at: string
          id: string
          is_draft: boolean
          published_at: string | null
          summary: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: string
        }
      }
      get_current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_job_initial_attachments: {
        Args: { p_matter_id: string }
        Returns: {
          file_name: string
          file_size: number
          file_type: string
          id: string
          uploaded_at: string
        }[]
      }
      get_legal_document_at: {
        Args: { p_at: string; p_doc_type: string }
        Returns: {
          change_notes: string | null
          content_html: string | null
          content_md: string
          created_at: string
          created_by: string | null
          doc_type: Database["public"]["Enums"]["legal_doc_type"]
          effective_at: string
          id: string
          is_draft: boolean
          published_at: string | null
          summary: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: string
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hybrid_document_search: {
        Args: {
          matter_filter?: string
          max_results?: number
          query_embedding?: string
          search_query: string
          semantic_weight?: number
          similarity_threshold?: number
          text_weight?: number
        }
        Returns: {
          combined_score: number
          content_text: string
          file_name: string
          file_size: number
          file_type: string
          id: string
          last_modified: string
          matter_id: string
          processing_status: string
          semantic_score: number
          sharepoint_id: string
          sharepoint_url: string
          text_score: number
        }[]
      }
      implement_change_request: {
        Args: { p_request_id: string }
        Returns: string
      }
      log_document_action: {
        Args: {
          p_action_type: Database["public"]["Enums"]["document_action_type"]
          p_details?: Json
          p_document_id: string
          p_ip_address?: unknown
          p_new_category?: Database["public"]["Enums"]["document_category"]
          p_old_category?: Database["public"]["Enums"]["document_category"]
          p_user_agent?: string
        }
        Returns: string
      }
      log_document_download: {
        Args: {
          p_document_id: string
          p_ip_address?: unknown
          p_user_agent?: string
        }
        Returns: string
      }
      log_document_view: {
        Args: {
          p_document_id: string
          p_ip_address?: unknown
          p_user_agent?: string
        }
        Returns: string
      }
      log_security_event: {
        Args: {
          _event_details: Json
          _event_type: string
          _ip_address?: unknown
          _risk_score?: number
          _session_id?: string
          _user_agent?: string
        }
        Returns: string
      }
      mark_capacity_sms_sent: {
        Args: { p_member_id: string; p_sent_at?: string }
        Returns: boolean
      }
      migrate_document_audit_log_ids: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      migrate_job_responses_ids: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      normalize_subject: {
        Args: { p_text: string }
        Returns: string
      }
      notify_other_responders_on_acceptance: {
        Args: { p_accepted_lawyer_id: string; p_job_id: string }
        Returns: undefined
      }
      null_unmappable_job_responses: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_threat_detection: {
        Args: {
          p_detection_data: Json
          p_pattern_id: string
          p_source_ip?: unknown
          p_user_id?: string
        }
        Returns: string
      }
      recalc_timesheet_totals: {
        Args: { p_timesheet_id: string }
        Returns: undefined
      }
      record_capacity_webhook: {
        Args: {
          p_capacity?: number
          p_member_id?: string
          p_message?: string
          p_phone?: string
          p_received_at?: string
        }
        Returns: boolean
      }
      record_legal_acceptance: {
        Args: { p_document_id: string; p_ip?: unknown; p_user_agent?: string }
        Returns: string
      }
      refresh_user_accessible_matters: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sanitize_phone: {
        Args: { p_phone: string }
        Returns: string
      }
      search_documents_by_embedding: {
        Args: {
          max_results?: number
          query_embedding: string
          similarity_threshold?: number
        }
        Returns: {
          content_text: string
          file_name: string
          file_size: number
          file_type: string
          id: string
          last_modified: string
          matter_id: string
          processing_status: string
          sharepoint_id: string
          sharepoint_url: string
          similarity_score: number
        }[]
      }
      should_refresh_immediately: {
        Args: { refresh_interval?: unknown }
        Returns: boolean
      }
      submit_counter_offer: {
        Args: {
          p_change_summary?: string
          p_counter_terms?: string
          p_estimated_delivery_date?: string
          p_estimated_hours?: number
          p_fixed_price_amount?: number
          p_parent_response_id: string
          p_payment_terms?: string
          p_payment_type: string
          p_proposed_rate?: number
          p_proposed_start_date?: string
          p_special_requirements?: string
        }
        Returns: string
      }
      submit_initial_response: {
        Args: {
          p_counter_terms?: string
          p_estimated_delivery_date?: string
          p_estimated_hours?: number
          p_fixed_price_amount?: number
          p_job_id: string
          p_payment_terms?: string
          p_payment_type: string
          p_proposed_rate?: number
          p_proposed_start_date?: string
          p_special_requirements?: string
        }
        Returns: string
      }
      trigger_automated_response: {
        Args: { p_alert_id: string }
        Returns: boolean
      }
      update_document_entities: {
        Args: { doc_id: string; document_text: string }
        Returns: undefined
      }
      validate_user_access: {
        Args: { check_user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      collaboration_interest: "instructing" | "picking_up_work" | "both"
      confidentiality_level: "low" | "medium" | "high" | "strict"
      document_action_type:
        | "upload"
        | "download"
        | "view"
        | "move"
        | "delete"
        | "categorize"
      document_category: "correspondence" | "drafts"
      job_status: "posted" | "in_progress" | "completed" | "cancelled"
      legal_doc_type: "terms_of_service" | "privacy_policy"
      matter_complexity: "simple" | "moderate" | "complex" | "highly_complex"
      member_status: "active" | "inactive" | "pending"
      proposal_status:
        | "submitted"
        | "under_review"
        | "accepted"
        | "rejected"
        | "withdrawn"
      urgency_level:
        | "low"
        | "medium"
        | "high"
        | "urgent"
        | "standard"
        | "flexible"
      verification_status: "verified" | "pending" | "unverified"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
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
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      collaboration_interest: ["instructing", "picking_up_work", "both"],
      confidentiality_level: ["low", "medium", "high", "strict"],
      document_action_type: [
        "upload",
        "download",
        "view",
        "move",
        "delete",
        "categorize",
      ],
      document_category: ["correspondence", "drafts"],
      job_status: ["posted", "in_progress", "completed", "cancelled"],
      legal_doc_type: ["terms_of_service", "privacy_policy"],
      matter_complexity: ["simple", "moderate", "complex", "highly_complex"],
      member_status: ["active", "inactive", "pending"],
      proposal_status: [
        "submitted",
        "under_review",
        "accepted",
        "rejected",
        "withdrawn",
      ],
      urgency_level: [
        "low",
        "medium",
        "high",
        "urgent",
        "standard",
        "flexible",
      ],
      verification_status: ["verified", "pending", "unverified"],
    },
  },
} as const
