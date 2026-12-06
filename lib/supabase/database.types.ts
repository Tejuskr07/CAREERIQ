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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      assessment_attempts: {
        Row: {
          answers: NonNullable<Json>
          calibration_score: number
          created_at: string
          id: number
          readiness_score: number
          role_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          calibration_score: number
          created_at?: string
          id?: never
          readiness_score: number
          role_id: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          calibration_score?: number
          created_at?: string
          id?: never
          readiness_score?: number
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_attempts_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_classes: {
        Row: {
          avg_readiness: number
          department: string
          diagnostic_completed_count: number
          id: string
          name: string
          overconfidence_share: number
          semester: string
          top_cohort_gap: string
          top_cohort_gap_pct: number
          total_enrolled: number
        }
        ComputedFields: never
        Insert: {
          avg_readiness?: number
          department: string
          diagnostic_completed_count?: number
          id: string
          name: string
          overconfidence_share?: number
          semester: string
          top_cohort_gap?: string
          top_cohort_gap_pct?: number
          total_enrolled?: number
        }
        Update: {
          avg_readiness?: number
          department?: string
          diagnostic_completed_count?: number
          id?: string
          name?: string
          overconfidence_share?: number
          semester?: string
          top_cohort_gap?: string
          top_cohort_gap_pct?: number
          total_enrolled?: number
        }
        Relationships: []
      }
      cohort_skill_snapshots: {
        Row: {
          blindspot_status: string
          class_id: string
          critical_count: number
          emerging_count: number
          id: number
          overconfident_pct: number
          ready_count: number
          skill_name: string
        }
        ComputedFields: never
        Insert: {
          blindspot_status: string
          class_id: string
          critical_count: number
          emerging_count: number
          id?: never
          overconfident_pct: number
          ready_count: number
          skill_name: string
        }
        Update: {
          blindspot_status?: string
          class_id?: string
          critical_count?: number
          emerging_count?: number
          id?: never
          overconfident_pct?: number
          ready_count?: number
          skill_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohort_skill_snapshots_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "cohort_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_students: {
        Row: {
          calibration_status: string
          class_id: string
          diagnostic_completed: boolean
          gap_score: number
          id: number
          name: string
          readiness_score: number
          target_role_id: string
          top_gap_skill: string
          usn: string
        }
        ComputedFields: never
        Insert: {
          calibration_status: string
          class_id: string
          diagnostic_completed?: boolean
          gap_score: number
          id?: never
          name: string
          readiness_score: number
          target_role_id: string
          top_gap_skill: string
          usn: string
        }
        Update: {
          calibration_status?: string
          class_id?: string
          diagnostic_completed?: boolean
          gap_score?: number
          id?: never
          name?: string
          readiness_score?: number
          target_role_id?: string
          top_gap_skill?: string
          usn?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohort_students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "cohort_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_students_target_role_id_fkey"
            columns: ["target_role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      diagnostic_questions: {
        Row: {
          code_snippet: string | null
          correct_index: number
          explanation: string
          id: string
          options: NonNullable<Json>
          question: string
          skill_id: string
          skill_name: string
        }
        ComputedFields: never
        Insert: {
          code_snippet?: string | null
          correct_index: number
          explanation: string
          id: string
          options: NonNullable<Json>
          question: string
          skill_id: string
          skill_name: string
        }
        Update: {
          code_snippet?: string | null
          correct_index?: number
          explanation?: string
          id?: string
          options?: NonNullable<Json>
          question?: string
          skill_id?: string
          skill_name?: string
        }
        Relationships: []
      }
      learning_tasks: {
        Row: {
          category: string
          description: string
          difficulty: string
          duration_minutes: number
          id: string
          level_gain: number
          llm_rationale: string
          resource_type: string
          skill_id: string
          skill_name: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          description: string
          difficulty: string
          duration_minutes: number
          id: string
          level_gain: number
          llm_rationale: string
          resource_type: string
          skill_id: string
          skill_name: string
          title: string
        }
        Update: {
          category?: string
          description?: string
          difficulty?: string
          duration_minutes?: number
          id?: string
          level_gain?: number
          llm_rationale?: string
          resource_type?: string
          skill_id?: string
          skill_name?: string
          title?: string
        }
        Relationships: []
      }
      lecture_plan_segments: {
        Row: {
          activity_type: string
          class_id: string
          cohort_impact: string
          duration_minutes: number
          id: number
          notes: string
          slot_variant: string
          step_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          class_id: string
          cohort_impact: string
          duration_minutes: number
          id?: never
          notes: string
          slot_variant: string
          step_order: number
          title: string
        }
        Update: {
          activity_type?: string
          class_id?: string
          cohort_impact?: string
          duration_minutes?: number
          id?: never
          notes?: string
          slot_variant?: string
          step_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lecture_plan_segments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "cohort_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          assessment_completed: boolean
          class_budget_minutes: number
          class_section: string
          created_at: string
          custom_resume_text: string
          email: string
          extracted_skills: NonNullable<Json>
          full_name: string
          id: string
          role: string
          selected_role_id: string
          self_study_budget_minutes: number
          updated_at: string
          usn: string | null
        }
        ComputedFields: never
        Insert: {
          assessment_completed?: boolean
          class_budget_minutes?: number
          class_section?: string
          created_at?: string
          custom_resume_text?: string
          email: string
          extracted_skills?: NonNullable<Json>
          full_name?: string
          id: string
          role?: string
          selected_role_id?: string
          self_study_budget_minutes?: number
          updated_at?: string
          usn?: string | null
        }
        Update: {
          assessment_completed?: boolean
          class_budget_minutes?: number
          class_section?: string
          created_at?: string
          custom_resume_text?: string
          email?: string
          extracted_skills?: NonNullable<Json>
          full_name?: string
          id?: string
          role?: string
          selected_role_id?: string
          self_study_budget_minutes?: number
          updated_at?: string
          usn?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_selected_role_id_fkey"
            columns: ["selected_role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: [
              "id",
            ]
          },
        ]
      }
      role_skills: {
        Row: {
          category: string
          id: number
          name: string
          required_level: number
          role_id: string
          skill_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          category: string
          id?: never
          name: string
          required_level: number
          role_id: string
          skill_id: string
          weight: number
        }
        Update: {
          category?: string
          id?: never
          name?: string
          required_level?: number
          role_id?: string
          skill_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "role_skills_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          category: string
          created_at: string
          description: string
          icon_name: string
          id: string
          onet_code: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description: string
          icon_name: string
          id: string
          onet_code: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          icon_name?: string
          id?: string
          onet_code?: string
          title?: string
        }
        Relationships: []
      }
      student_skill_ratings: {
        Row: {
          id: number
          measured_level: number
          self_level: number
          skill_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          measured_level?: number
          self_level?: number
          skill_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: never
          measured_level?: number
          self_level?: number
          skill_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_skill_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_task_completions: {
        Row: {
          completed_at: string
          id: number
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: never
          task_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: never
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_task_completions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "learning_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_task_completions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
