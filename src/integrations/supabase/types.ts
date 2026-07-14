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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      ai_logs: {
        Row: {
          created_at: string
          duration_ms: number | null
          error: string | null
          function_name: string
          id: string
          model: string | null
          status: string
          tokens_in: number | null
          tokens_out: number | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          function_name: string
          id?: string
          model?: string | null
          status?: string
          tokens_in?: number | null
          tokens_out?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          function_name?: string
          id?: string
          model?: string | null
          status?: string
          tokens_in?: number | null
          tokens_out?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      applications: {
        Row: {
          answers: Json | null
          auto_match_score: number | null
          confidence_level: number | null
          cover_letter: string | null
          created_at: string
          id: string
          job_id: string
          notes: string | null
          queued_reason: string | null
          response_received_at: string | null
          resume_id: string | null
          status: Database["public"]["Enums"]["application_status"]
          submitted_at: string | null
          tailored_resume_url: string | null
          unanswered_questions: Json
          updated_at: string
          user_id: string
          warnings: Json | null
        }
        Insert: {
          answers?: Json | null
          auto_match_score?: number | null
          confidence_level?: number | null
          cover_letter?: string | null
          created_at?: string
          id?: string
          job_id: string
          notes?: string | null
          queued_reason?: string | null
          response_received_at?: string | null
          resume_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          tailored_resume_url?: string | null
          unanswered_questions?: Json
          updated_at?: string
          user_id: string
          warnings?: Json | null
        }
        Update: {
          answers?: Json | null
          auto_match_score?: number | null
          confidence_level?: number | null
          cover_letter?: string | null
          created_at?: string
          id?: string
          job_id?: string
          notes?: string | null
          queued_reason?: string | null
          response_received_at?: string | null
          resume_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          tailored_resume_url?: string | null
          unanswered_questions?: Json
          updated_at?: string
          user_id?: string
          warnings?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
        ]
      }
      auto_apply_runs: {
        Row: {
          applied_count: number
          details: Json
          error: string | null
          finished_at: string | null
          id: string
          queued_count: number
          skipped_count: number
          started_at: string
          user_id: string
        }
        Insert: {
          applied_count?: number
          details?: Json
          error?: string | null
          finished_at?: string | null
          id?: string
          queued_count?: number
          skipped_count?: number
          started_at?: string
          user_id: string
        }
        Update: {
          applied_count?: number
          details?: Json
          error?: string | null
          finished_at?: string | null
          id?: string
          queued_count?: number
          skipped_count?: number
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      company_cooldowns: {
        Row: {
          company: string
          id: string
          last_applied_at: string
          user_id: string
        }
        Insert: {
          company: string
          id?: string
          last_applied_at?: string
          user_id: string
        }
        Update: {
          company?: string
          id?: string
          last_applied_at?: string
          user_id?: string
        }
        Relationships: []
      }
      connector_settings: {
        Row: {
          connector_type: string
          enabled: boolean
          id: string
          job_count: number | null
          last_fetch: string | null
          name: string
          rate_limit: string | null
          status: string
          updated_at: string
        }
        Insert: {
          connector_type?: string
          enabled?: boolean
          id: string
          job_count?: number | null
          last_fetch?: string | null
          name: string
          rate_limit?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          connector_type?: string
          enabled?: boolean
          id?: string
          job_count?: number | null
          last_fetch?: string | null
          name?: string
          rate_limit?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      error_logs: {
        Row: {
          context: Json | null
          created_at: string
          error_message: string
          error_stack: string | null
          function_name: string
          id: string
          severity: string
          user_id: string | null
        }
        Insert: {
          context?: Json | null
          created_at?: string
          error_message: string
          error_stack?: string | null
          function_name: string
          id?: string
          severity?: string
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          error_message?: string
          error_stack?: string | null
          function_name?: string
          id?: string
          severity?: string
          user_id?: string | null
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          category: string
          description: string | null
          enabled: boolean
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          category?: string
          description?: string | null
          enabled?: boolean
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          category?: string
          description?: string | null
          enabled?: boolean
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      job_matches: {
        Row: {
          created_at: string
          experience_match_score: number | null
          id: string
          is_dismissed: boolean | null
          job_id: string
          location_compatibility_score: number | null
          match_score: number
          salary_compatibility_score: number | null
          skill_overlap_score: number | null
          title_similarity_score: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          experience_match_score?: number | null
          id?: string
          is_dismissed?: boolean | null
          job_id: string
          location_compatibility_score?: number | null
          match_score: number
          salary_compatibility_score?: number | null
          skill_overlap_score?: number | null
          title_similarity_score?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          experience_match_score?: number | null
          id?: string
          is_dismissed?: boolean | null
          job_id?: string
          location_compatibility_score?: number | null
          match_score?: number
          salary_compatibility_score?: number | null
          skill_overlap_score?: number | null
          title_similarity_score?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_matches_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_preferences: {
        Row: {
          created_at: string
          employment_types:
            | Database["public"]["Enums"]["employment_type"][]
            | null
          id: string
          needs_visa_sponsorship: boolean | null
          preferred_industries: string[] | null
          preferred_locations: string[] | null
          salary_max: number | null
          salary_min: number | null
          salary_unit: Database["public"]["Enums"]["salary_unit"] | null
          updated_at: string
          user_id: string
          willing_to_relocate: boolean | null
          work_locations: Database["public"]["Enums"]["work_location"][] | null
        }
        Insert: {
          created_at?: string
          employment_types?:
            | Database["public"]["Enums"]["employment_type"][]
            | null
          id?: string
          needs_visa_sponsorship?: boolean | null
          preferred_industries?: string[] | null
          preferred_locations?: string[] | null
          salary_max?: number | null
          salary_min?: number | null
          salary_unit?: Database["public"]["Enums"]["salary_unit"] | null
          updated_at?: string
          user_id: string
          willing_to_relocate?: boolean | null
          work_locations?: Database["public"]["Enums"]["work_location"][] | null
        }
        Update: {
          created_at?: string
          employment_types?:
            | Database["public"]["Enums"]["employment_type"][]
            | null
          id?: string
          needs_visa_sponsorship?: boolean | null
          preferred_industries?: string[] | null
          preferred_locations?: string[] | null
          salary_max?: number | null
          salary_min?: number | null
          salary_unit?: Database["public"]["Enums"]["salary_unit"] | null
          updated_at?: string
          user_id?: string
          willing_to_relocate?: boolean | null
          work_locations?: Database["public"]["Enums"]["work_location"][] | null
        }
        Relationships: []
      }
      jobs: {
        Row: {
          application_url: string | null
          company: string
          created_at: string
          description: string | null
          embedded_at: string | null
          embedding: string | null
          employment_type: Database["public"]["Enums"]["employment_type"] | null
          expires_at: string | null
          external_id: string | null
          fingerprint: string | null
          id: string
          location: string | null
          posted_at: string | null
          required_experience_years: number | null
          required_skills: string[] | null
          salary_max: number | null
          salary_min: number | null
          salary_unit: Database["public"]["Enums"]["salary_unit"] | null
          source: string | null
          title: string
          work_location: Database["public"]["Enums"]["work_location"] | null
        }
        Insert: {
          application_url?: string | null
          company: string
          created_at?: string
          description?: string | null
          embedded_at?: string | null
          embedding?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          expires_at?: string | null
          external_id?: string | null
          fingerprint?: string | null
          id?: string
          location?: string | null
          posted_at?: string | null
          required_experience_years?: number | null
          required_skills?: string[] | null
          salary_max?: number | null
          salary_min?: number | null
          salary_unit?: Database["public"]["Enums"]["salary_unit"] | null
          source?: string | null
          title: string
          work_location?: Database["public"]["Enums"]["work_location"] | null
        }
        Update: {
          application_url?: string | null
          company?: string
          created_at?: string
          description?: string | null
          embedded_at?: string | null
          embedding?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          expires_at?: string | null
          external_id?: string | null
          fingerprint?: string | null
          id?: string
          location?: string | null
          posted_at?: string | null
          required_experience_years?: number | null
          required_skills?: string[] | null
          salary_max?: number | null
          salary_min?: number | null
          salary_unit?: Database["public"]["Enums"]["salary_unit"] | null
          source?: string | null
          title?: string
          work_location?: Database["public"]["Enums"]["work_location"] | null
        }
        Relationships: []
      }
      linkedin_connections: {
        Row: {
          access_token: string
          created_at: string
          easy_apply_enabled: boolean
          expires_at: string | null
          id: string
          last_synced_at: string | null
          profile_urn: string | null
          refresh_token: string | null
          scope: string | null
          session_cookie_encrypted: string | null
          updated_at: string
          user_id: string
          worker_url: string | null
        }
        Insert: {
          access_token: string
          created_at?: string
          easy_apply_enabled?: boolean
          expires_at?: string | null
          id?: string
          last_synced_at?: string | null
          profile_urn?: string | null
          refresh_token?: string | null
          scope?: string | null
          session_cookie_encrypted?: string | null
          updated_at?: string
          user_id: string
          worker_url?: string | null
        }
        Update: {
          access_token?: string
          created_at?: string
          easy_apply_enabled?: boolean
          expires_at?: string | null
          id?: string
          last_synced_at?: string | null
          profile_urn?: string | null
          refresh_token?: string | null
          scope?: string | null
          session_cookie_encrypted?: string | null
          updated_at?: string
          user_id?: string
          worker_url?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          ai_calls_per_day: number
          applications_per_day: number
          created_at: string
          features: Json
          id: string
          job_matches_per_day: number
          name: string
          price_cents: number
        }
        Insert: {
          ai_calls_per_day?: number
          applications_per_day?: number
          created_at?: string
          features?: Json
          id: string
          job_matches_per_day?: number
          name: string
          price_cents?: number
        }
        Update: {
          ai_calls_per_day?: number
          applications_per_day?: number
          created_at?: string
          features?: Json
          id?: string
          job_matches_per_day?: number
          name?: string
          price_cents?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          auto_apply_enabled: boolean
          auto_apply_min_score: number
          auto_apply_paused_until: string | null
          auto_apply_strict_filters: boolean
          bio: string | null
          blacklist_companies: string[] | null
          blacklist_keywords: string[] | null
          certifications: string[] | null
          country: string | null
          created_at: string
          email: string
          full_name: string | null
          headline: string | null
          id: string
          is_public: boolean
          last_auto_run_at: string | null
          linkedin_connected_at: string | null
          linkedin_easy_apply_enabled: boolean
          phone: string | null
          portfolio_links: string[] | null
          public_slug: string | null
          subscription_tier: Database["public"]["Enums"]["subscription_tier"]
          training_wheels_remaining: number
          updated_at: string
          user_id: string
          years_of_experience: number | null
        }
        Insert: {
          address?: string | null
          auto_apply_enabled?: boolean
          auto_apply_min_score?: number
          auto_apply_paused_until?: string | null
          auto_apply_strict_filters?: boolean
          bio?: string | null
          blacklist_companies?: string[] | null
          blacklist_keywords?: string[] | null
          certifications?: string[] | null
          country?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          headline?: string | null
          id?: string
          is_public?: boolean
          last_auto_run_at?: string | null
          linkedin_connected_at?: string | null
          linkedin_easy_apply_enabled?: boolean
          phone?: string | null
          portfolio_links?: string[] | null
          public_slug?: string | null
          subscription_tier?: Database["public"]["Enums"]["subscription_tier"]
          training_wheels_remaining?: number
          updated_at?: string
          user_id: string
          years_of_experience?: number | null
        }
        Update: {
          address?: string | null
          auto_apply_enabled?: boolean
          auto_apply_min_score?: number
          auto_apply_paused_until?: string | null
          auto_apply_strict_filters?: boolean
          bio?: string | null
          blacklist_companies?: string[] | null
          blacklist_keywords?: string[] | null
          certifications?: string[] | null
          country?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          headline?: string | null
          id?: string
          is_public?: boolean
          last_auto_run_at?: string | null
          linkedin_connected_at?: string | null
          linkedin_easy_apply_enabled?: boolean
          phone?: string | null
          portfolio_links?: string[] | null
          public_slug?: string | null
          subscription_tier?: Database["public"]["Enums"]["subscription_tier"]
          training_wheels_remaining?: number
          updated_at?: string
          user_id?: string
          years_of_experience?: number | null
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          completed_at: string | null
          created_at: string
          id: string
          referred_user_id: string | null
          referrer_id: string
          status: string
        }
        Insert: {
          code: string
          completed_at?: string | null
          created_at?: string
          id?: string
          referred_user_id?: string | null
          referrer_id: string
          status?: string
        }
        Update: {
          code?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          referred_user_id?: string | null
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      resumes: {
        Row: {
          confidence_score: number | null
          created_at: string
          education: Json | null
          embedded_at: string | null
          embedding: string | null
          file_name: string
          file_url: string
          id: string
          is_primary: boolean | null
          parsed_data: Json | null
          raw_text: string | null
          skills: string[] | null
          tools: string[] | null
          updated_at: string
          user_id: string
          work_history: Json | null
        }
        Insert: {
          confidence_score?: number | null
          created_at?: string
          education?: Json | null
          embedded_at?: string | null
          embedding?: string | null
          file_name: string
          file_url: string
          id?: string
          is_primary?: boolean | null
          parsed_data?: Json | null
          raw_text?: string | null
          skills?: string[] | null
          tools?: string[] | null
          updated_at?: string
          user_id: string
          work_history?: Json | null
        }
        Update: {
          confidence_score?: number | null
          created_at?: string
          education?: Json | null
          embedded_at?: string | null
          embedding?: string | null
          file_name?: string
          file_url?: string
          id?: string
          is_primary?: boolean | null
          parsed_data?: Json | null
          raw_text?: string | null
          skills?: string[] | null
          tools?: string[] | null
          updated_at?: string
          user_id?: string
          work_history?: Json | null
        }
        Relationships: []
      }
      saved_jobs: {
        Row: {
          company: string | null
          created_at: string
          external_url: string | null
          id: string
          job_id: string | null
          notes: string | null
          source: string | null
          title: string | null
          user_id: string
        }
        Insert: {
          company?: string | null
          created_at?: string
          external_url?: string | null
          id?: string
          job_id?: string | null
          notes?: string | null
          source?: string | null
          title?: string | null
          user_id: string
        }
        Update: {
          company?: string | null
          created_at?: string
          external_url?: string | null
          id?: string
          job_id?: string | null
          notes?: string | null
          source?: string | null
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_quota: {
        Args: { _kind: string; _user_id: string }
        Returns: boolean
      }
      get_user_quota: {
        Args: { _user_id: string }
        Returns: {
          ai_calls_limit: number
          ai_calls_used: number
          applications_limit: number
          applications_used: number
          tier: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      match_jobs_semantic: {
        Args: { _limit?: number; _user_embedding: string }
        Returns: {
          job_id: string
          similarity_score: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user"
      application_status:
        | "queued"
        | "approved"
        | "submitted"
        | "response_received"
        | "interview"
        | "rejected"
        | "withdrawn"
        | "awaiting_user_review"
      employment_type:
        | "full_time"
        | "part_time"
        | "contract"
        | "temporary"
        | "internship"
      salary_unit: "hourly" | "monthly" | "yearly"
      subscription_tier: "free" | "pro"
      work_location: "remote" | "hybrid" | "onsite"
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
      app_role: ["admin", "user"],
      application_status: [
        "queued",
        "approved",
        "submitted",
        "response_received",
        "interview",
        "rejected",
        "withdrawn",
        "awaiting_user_review",
      ],
      employment_type: [
        "full_time",
        "part_time",
        "contract",
        "temporary",
        "internship",
      ],
      salary_unit: ["hourly", "monthly", "yearly"],
      subscription_tier: ["free", "pro"],
      work_location: ["remote", "hybrid", "onsite"],
    },
  },
} as const
