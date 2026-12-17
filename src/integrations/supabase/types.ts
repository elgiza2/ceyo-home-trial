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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agent_action_requests: {
        Row: {
          account_id: string
          arguments: NonNullable<Json>
          conversation_id: string
          created_at: string
          id: string
          result: Json | null
          status: string
          tool_slug: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          arguments?: NonNullable<Json>
          conversation_id: string
          created_at?: string
          id?: string
          result?: Json | null
          status?: string
          tool_slug: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          arguments?: NonNullable<Json>
          conversation_id?: string
          created_at?: string
          id?: string
          result?: Json | null
          status?: string
          tool_slug?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_action_requests_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_artifacts: {
        Row: {
          bot_id: string | null
          created_at: string
          id: string
          mime: string
          name: string
          size_bytes: number
          storage_path: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          created_at?: string
          id?: string
          mime: string
          name: string
          size_bytes: number
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          created_at?: string
          id?: string
          mime?: string
          name?: string
          size_bytes?: number
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_artifacts_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_browser_contexts: {
        Row: {
          bot_id: string
          browser_use_profile_id: string | null
          context_id: string | null
          created_at: string
          hyperbrowser_profile_id: string | null
          hyperbrowser_profiles: NonNullable<Json>
          id: string
          lease_token: string | null
          lease_until: string | null
          project_id: string | null
          session_connect_url: string | null
          session_expires_at: string | null
          session_id: string | null
          session_key_id: string | null
          session_live_url: string | null
          session_provider: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          browser_use_profile_id?: string | null
          context_id?: string | null
          created_at?: string
          hyperbrowser_profile_id?: string | null
          hyperbrowser_profiles?: NonNullable<Json>
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          project_id?: string | null
          session_connect_url?: string | null
          session_expires_at?: string | null
          session_id?: string | null
          session_key_id?: string | null
          session_live_url?: string | null
          session_provider?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string
          browser_use_profile_id?: string | null
          context_id?: string | null
          created_at?: string
          hyperbrowser_profile_id?: string | null
          hyperbrowser_profiles?: NonNullable<Json>
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          project_id?: string | null
          session_connect_url?: string | null
          session_expires_at?: string | null
          session_id?: string | null
          session_key_id?: string | null
          session_live_url?: string | null
          session_provider?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_browser_contexts_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: true
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_browser_tasks: {
        Row: {
          bot_id: string
          conversation_id: string | null
          created_at: string
          host: string
          id: string
          last_action: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          conversation_id?: string | null
          created_at?: string
          host?: string
          id?: string
          last_action?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string
          conversation_id?: string | null
          created_at?: string
          host?: string
          id?: string
          last_action?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_browser_tasks_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_browser_tasks_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_calls: {
        Row: {
          bot_id: string | null
          conversation_id: string | null
          created_at: string
          id: string
          kind: string
          reason: string
          ring_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          reason?: string
          ring_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          reason?: string
          ring_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_calls_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_calls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_documents: {
        Row: {
          bot_id: string | null
          content: string
          created_at: string
          id: string
          mime: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          content: string
          created_at?: string
          id?: string
          mime: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          content?: string
          created_at?: string
          id?: string
          mime?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_documents_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_job_effects: {
        Row: {
          created_at: string
          fingerprint: string
          id: string
          job_id: string
          result: string | null
          status: string
          tool_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fingerprint: string
          id?: string
          job_id: string
          result?: string | null
          status?: string
          tool_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          fingerprint?: string
          id?: string
          job_id?: string
          result?: string | null
          status?: string
          tool_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_job_effects_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "agent_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_jobs: {
        Row: {
          attempts: number
          bot_id: string | null
          budget_steps: number
          cancel_requested_at: string | null
          checkpoint: Json | null
          conversation_id: string
          created_at: string
          cursor_at: string
          deadline_at: string | null
          error: string | null
          event_id: string | null
          goal: string
          id: string
          kind: string
          last_update_at: string | null
          lease_until: string | null
          next_run_at: string | null
          notified_at: string | null
          notify_call: boolean
          priority: number
          progress: Json | null
          result: string | null
          source: string | null
          status: string
          steps_used: number
          system_prompt: string
          tool_log: Json | null
          updated_at: string
          user_id: string
          waiting_detail: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          bot_id?: string | null
          budget_steps?: number
          cancel_requested_at?: string | null
          checkpoint?: Json | null
          conversation_id: string
          created_at?: string
          cursor_at?: string
          deadline_at?: string | null
          error?: string | null
          event_id?: string | null
          goal: string
          id?: string
          kind?: string
          last_update_at?: string | null
          lease_until?: string | null
          next_run_at?: string | null
          notified_at?: string | null
          notify_call?: boolean
          priority?: number
          progress?: Json | null
          result?: string | null
          source?: string | null
          status?: string
          steps_used?: number
          system_prompt: string
          tool_log?: Json | null
          updated_at?: string
          user_id: string
          waiting_detail?: string | null
        }
        Update: {
          attempts?: number
          bot_id?: string | null
          budget_steps?: number
          cancel_requested_at?: string | null
          checkpoint?: Json | null
          conversation_id?: string
          created_at?: string
          cursor_at?: string
          deadline_at?: string | null
          error?: string | null
          event_id?: string | null
          goal?: string
          id?: string
          kind?: string
          last_update_at?: string | null
          lease_until?: string | null
          next_run_at?: string | null
          notified_at?: string | null
          notify_call?: boolean
          priority?: number
          progress?: Json | null
          result?: string | null
          source?: string | null
          status?: string
          steps_used?: number
          system_prompt?: string
          tool_log?: Json | null
          updated_at?: string
          user_id?: string
          waiting_detail?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_jobs_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_jobs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_memories: {
        Row: {
          bot_id: string | null
          content: string
          created_at: string
          id: string
          kind: string
          source: string | null
          source_conversation_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          content: string
          created_at?: string
          id?: string
          kind?: string
          source?: string | null
          source_conversation_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          content?: string
          created_at?: string
          id?: string
          kind?: string
          source?: string | null
          source_conversation_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_memories_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_memories_source_conversation_id_fkey"
            columns: ["source_conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_plans: {
        Row: {
          bot_id: string | null
          conversation_id: string | null
          id: string
          steps: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          conversation_id?: string | null
          id?: string
          steps?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          conversation_id?: string | null
          id?: string
          steps?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_routine_runs: {
        Row: {
          created_at: string
          error: string | null
          id: string
          result: string | null
          routine_id: string
          scheduled_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          result?: string | null
          routine_id: string
          scheduled_at: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          result?: string | null
          routine_id?: string
          scheduled_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_routine_runs_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "agent_routines"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_routines: {
        Row: {
          active: boolean
          conversation_id: string
          created_at: string
          goal: string
          id: string
          interval_hours: number
          interval_minutes: number | null
          last_error: string | null
          last_result: string | null
          lease_until: string | null
          next_run_at: string
          schedule_anchor_at: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          conversation_id: string
          created_at?: string
          goal: string
          id?: string
          interval_hours: number
          interval_minutes?: number | null
          last_error?: string | null
          last_result?: string | null
          lease_until?: string | null
          next_run_at: string
          schedule_anchor_at?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          conversation_id?: string
          created_at?: string
          goal?: string
          id?: string
          interval_hours?: number
          interval_minutes?: number | null
          last_error?: string | null
          last_result?: string | null
          lease_until?: string | null
          next_run_at?: string
          schedule_anchor_at?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_routines_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          attempts: number
          bot_id: string | null
          conversation_id: string
          created_at: string
          cursor_at: string
          error: string | null
          id: string
          lease_until: string | null
          state: Json | null
          status: string
          time_zone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          bot_id?: string | null
          conversation_id: string
          created_at?: string
          cursor_at?: string
          error?: string | null
          id: string
          lease_until?: string | null
          state?: Json | null
          status?: string
          time_zone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          bot_id?: string | null
          conversation_id?: string
          created_at?: string
          cursor_at?: string
          error?: string | null
          id?: string
          lease_until?: string | null
          state?: Json | null
          status?: string
          time_zone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_sandboxes: {
        Row: {
          access_token: string | null
          conversation_id: string
          created_at: string
          domain: string
          sandbox_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          conversation_id: string
          created_at?: string
          domain?: string
          sandbox_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string | null
          conversation_id?: string
          created_at?: string
          domain?: string
          sandbox_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_sandboxes_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_trials: {
        Row: {
          ends_at: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ends_at?: string
          started_at?: string
          user_id: string
        }
        Update: {
          ends_at?: string
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_usage_balances: {
        Row: {
          allowance_usd: number
          created_at: string
          spent_usd: number
          updated_at: string
          usage_day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowance_usd?: number
          created_at?: string
          spent_usd?: number
          updated_at?: string
          usage_day?: string
          user_id: string
        }
        Update: {
          allowance_usd?: number
          created_at?: string
          spent_usd?: number
          updated_at?: string
          usage_day?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_usage_balances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_usage_operations: {
        Row: {
          amount_usd: number
          created_at: string
          id: string
          operation_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          id?: string
          operation_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_usd?: number
          created_at?: string
          id?: string
          operation_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_usage_operations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bo_abliteration_keys: {
        Row: {
          api_key: string
          cooldown_until: string | null
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          notes: string | null
          priority: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          priority?: number
          status?: string
          updated_at?: string
        }
        Update: {
          api_key?: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          priority?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_admin_bot_state: {
        Row: {
          authorized: boolean
          awaiting_provider: string | null
          chat_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          authorized?: boolean
          awaiting_provider?: string | null
          chat_id: string
          updated_at?: string
        }
        Update: {
          authorized?: boolean
          awaiting_provider?: string | null
          chat_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_admin_error_log: {
        Row: {
          context: Json | null
          created_at: string
          id: string
          message: string
          notified: boolean
          raw_error: string | null
          route: string | null
          source: string
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          context?: Json | null
          created_at?: string
          id?: string
          message: string
          notified?: boolean
          raw_error?: string | null
          route?: string | null
          source: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          id?: string
          message?: string
          notified?: boolean
          raw_error?: string | null
          route?: string | null
          source?: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_admin_notifications: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          read: boolean
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          read?: boolean
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          read?: boolean
          type?: string
        }
        Relationships: []
      }
      bo_agent_checkpoints: {
        Row: {
          created_at: string
          fingerprint: string | null
          id: string
          last_action: string | null
          run_id: string | null
          state: Json | null
          step_number: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fingerprint?: string | null
          id?: string
          last_action?: string | null
          run_id?: string | null
          state?: Json | null
          step_number?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          fingerprint?: string | null
          id?: string
          last_action?: string | null
          run_id?: string | null
          state?: Json | null
          step_number?: number
          user_id?: string | null
        }
        Relationships: []
      }
      bo_agent_credentials: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          login_email: string | null
          notes: string | null
          password: string | null
          site: string
          site_url: string | null
          updated_at: string
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          login_email?: string | null
          notes?: string | null
          password?: string | null
          site: string
          site_url?: string | null
          updated_at?: string
          user_id?: string | null
          username?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          login_email?: string | null
          notes?: string | null
          password?: string | null
          site?: string
          site_url?: string | null
          updated_at?: string
          user_id?: string | null
          username?: string | null
        }
        Relationships: []
      }
      bo_agent_evals: {
        Row: {
          created_at: string
          criterion: string
          id: string
          judge_model: string
          passed: boolean | null
          reasoning: string | null
          score: number | null
          trace_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criterion: string
          id?: string
          judge_model: string
          passed?: boolean | null
          reasoning?: string | null
          score?: number | null
          trace_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          criterion?: string
          id?: string
          judge_model?: string
          passed?: boolean | null
          reasoning?: string | null
          score?: number | null
          trace_id?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_agent_golden_dataset: {
        Row: {
          created_at: string
          expected_criteria: NonNullable<Json>
          id: string
          input: string
          is_active: boolean | null
          label: string
          tags: string[] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_criteria?: NonNullable<Json>
          id?: string
          input: string
          is_active?: boolean | null
          label: string
          tags?: string[] | null
        }
        Update: {
          created_at?: string
          expected_criteria?: NonNullable<Json>
          id?: string
          input?: string
          is_active?: boolean | null
          label?: string
          tags?: string[] | null
        }
        Relationships: []
      }
      bo_agent_incidents: {
        Row: {
          agent_id: string | null
          description: string | null
          id: string
          metadata: Json | null
          opened_at: string
          resolved_at: string | null
          severity: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          opened_at?: string
          resolved_at?: string | null
          severity?: string
          status?: string
          title: string
        }
        Update: {
          agent_id?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          opened_at?: string
          resolved_at?: string | null
          severity?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      bo_agent_memory: {
        Row: {
          confidence: number | null
          content: string | null
          created_at: string
          domain: string | null
          hits: number | null
          id: string
          key: string | null
          kind: string | null
          last_used_at: string | null
          source_run_id: string | null
          updated_at: string
          user_id: string | null
          value: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          content?: string | null
          created_at?: string
          domain?: string | null
          hits?: number | null
          id?: string
          key?: string | null
          kind?: string | null
          last_used_at?: string | null
          source_run_id?: string | null
          updated_at?: string
          user_id?: string | null
          value?: string | null
        }
        Update: {
          confidence?: number | null
          content?: string | null
          created_at?: string
          domain?: string | null
          hits?: number | null
          id?: string
          key?: string | null
          kind?: string | null
          last_used_at?: string | null
          source_run_id?: string | null
          updated_at?: string
          user_id?: string | null
          value?: string | null
        }
        Relationships: []
      }
      bo_agent_memory_files: {
        Row: {
          content: string
          conversation_id: string | null
          created_at: string
          id: string
          path: string
          tokens_estimate: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          path: string
          tokens_estimate?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          path?: string
          tokens_estimate?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_agent_messages: {
        Row: {
          content: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: string
          session_id: string
          tool_calls: Json | null
          tool_results: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role: string
          session_id: string
          tool_calls?: Json | null
          tool_results?: Json | null
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: string
          session_id?: string
          tool_calls?: Json | null
          tool_results?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      bo_agent_observations: {
        Row: {
          agent_id: string | null
          context: Json | null
          created_at: string
          id: string
          message: string | null
          metric: string
          severity: string
          threshold: number | null
          value: number | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          message?: string | null
          metric: string
          severity?: string
          threshold?: number | null
          value?: number | null
        }
        Update: {
          agent_id?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          message?: string | null
          metric?: string
          severity?: string
          threshold?: number | null
          value?: number | null
        }
        Relationships: []
      }
      bo_agent_plans: {
        Row: {
          created_at: string
          goal: string | null
          id: string
          review: Json | null
          run_id: string | null
          steps: Json | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal?: string | null
          id?: string
          review?: Json | null
          run_id?: string | null
          steps?: Json | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          goal?: string | null
          id?: string
          review?: Json | null
          run_id?: string | null
          steps?: Json | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_agent_proposals: {
        Row: {
          agent_id: string | null
          created_at: string
          decided_by: string | null
          executed_at: string | null
          id: string
          kind: string
          payload: NonNullable<Json>
          rationale: string | null
          result: Json | null
          run_id: string | null
          status: string
          telegram_chat_id: number | null
          telegram_message_id: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          created_at?: string
          decided_by?: string | null
          executed_at?: string | null
          id?: string
          kind: string
          payload?: NonNullable<Json>
          rationale?: string | null
          result?: Json | null
          run_id?: string | null
          status?: string
          telegram_chat_id?: number | null
          telegram_message_id?: number | null
          title: string
        }
        Update: {
          agent_id?: string | null
          created_at?: string
          decided_by?: string | null
          executed_at?: string | null
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          rationale?: string | null
          result?: Json | null
          run_id?: string | null
          status?: string
          telegram_chat_id?: number | null
          telegram_message_id?: number | null
          title?: string
        }
        Relationships: []
      }
      bo_agent_questions: {
        Row: {
          answer: string | null
          answered_at: string | null
          asked_at: string
          created_at: string
          id: string
          options: Json | null
          question: string
          reason: string | null
          run_id: string | null
          sensitive: boolean | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          asked_at?: string
          created_at?: string
          id?: string
          options?: Json | null
          question: string
          reason?: string | null
          run_id?: string | null
          sensitive?: boolean | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          asked_at?: string
          created_at?: string
          id?: string
          options?: Json | null
          question?: string
          reason?: string | null
          run_id?: string | null
          sensitive?: boolean | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_agent_runs: {
        Row: {
          agent_id: string
          e2b_ms: number | null
          ended_at: string | null
          error: string | null
          id: string
          output_summary: string | null
          proposals_count: number | null
          started_at: string
          status: string
          tokens_used: number | null
          trigger: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          e2b_ms?: number | null
          ended_at?: string | null
          error?: string | null
          id?: string
          output_summary?: string | null
          proposals_count?: number | null
          started_at?: string
          status?: string
          tokens_used?: number | null
          trigger?: string
        }
        Update: {
          agent_id?: string
          e2b_ms?: number | null
          ended_at?: string | null
          error?: string | null
          id?: string
          output_summary?: string | null
          proposals_count?: number | null
          started_at?: string
          status?: string
          tokens_used?: number | null
          trigger?: string
        }
        Relationships: []
      }
      bo_agent_sessions: {
        Row: {
          agent_slug: string
          created_at: string
          ended_at: string | null
          id: string
          last_message_at: string | null
          manus_api_key_id: string | null
          manus_cursor: string | null
          manus_task_id: string | null
          manus_task_url: string | null
          metadata: NonNullable<Json>
          sandbox_id: string | null
          sandbox_status: string | null
          started_at: string
          status: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_slug: string
          created_at?: string
          ended_at?: string | null
          id?: string
          last_message_at?: string | null
          manus_api_key_id?: string | null
          manus_cursor?: string | null
          manus_task_id?: string | null
          manus_task_url?: string | null
          metadata?: NonNullable<Json>
          sandbox_id?: string | null
          sandbox_status?: string | null
          started_at?: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_slug?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          last_message_at?: string | null
          manus_api_key_id?: string | null
          manus_cursor?: string | null
          manus_task_id?: string | null
          manus_task_url?: string | null
          metadata?: NonNullable<Json>
          sandbox_id?: string | null
          sandbox_status?: string | null
          started_at?: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_agent_tick_config: {
        Row: {
          created_at: string
          id: boolean
          secret: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          secret?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          secret?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bo_agent_tool_bindings: {
        Row: {
          agent_slug: string
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          tool_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_slug: string
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          tool_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_slug?: string
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          tool_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_agent_tool_invocations: {
        Row: {
          agent_slug: string | null
          created_at: string
          credits_charged: number
          error: string | null
          id: string
          input: NonNullable<Json>
          latency_ms: number | null
          output: Json | null
          session_id: string | null
          status: string
          tool_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_slug?: string | null
          created_at?: string
          credits_charged?: number
          error?: string | null
          id?: string
          input?: NonNullable<Json>
          latency_ms?: number | null
          output?: Json | null
          session_id?: string | null
          status?: string
          tool_key: string
          user_id: string
        }
        Update: {
          agent_slug?: string | null
          created_at?: string
          credits_charged?: number
          error?: string | null
          id?: string
          input?: NonNullable<Json>
          latency_ms?: number | null
          output?: Json | null
          session_id?: string | null
          status?: string
          tool_key?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_agent_tools_registry: {
        Row: {
          base_credits: number
          category: string
          created_at: string
          credit_formula: Json | null
          description: string | null
          description_ar: string | null
          edge_function: string
          icon: string | null
          id: string
          input_schema: NonNullable<Json>
          is_active: boolean
          name: string
          name_ar: string | null
          output_kind: string
          requires_premium: boolean
          sort_order: number
          tool_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_credits?: number
          category: string
          created_at?: string
          credit_formula?: Json | null
          description?: string | null
          description_ar?: string | null
          edge_function: string
          icon?: string | null
          id?: string
          input_schema?: NonNullable<Json>
          is_active?: boolean
          name: string
          name_ar?: string | null
          output_kind?: string
          requires_premium?: boolean
          sort_order?: number
          tool_key: string
          updated_at?: string
        }
        Update: {
          base_credits?: number
          category?: string
          created_at?: string
          credit_formula?: Json | null
          description?: string | null
          description_ar?: string | null
          edge_function?: string
          icon?: string | null
          id?: string
          input_schema?: NonNullable<Json>
          is_active?: boolean
          name?: string
          name_ar?: string | null
          output_kind?: string
          requires_premium?: boolean
          sort_order?: number
          tool_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_agent_traces: {
        Row: {
          activity: Json | null
          cached_tokens: number | null
          completion_tokens: number | null
          conversation_id: string | null
          created_at: string
          deferred: boolean | null
          error: string | null
          id: string
          input: Json | null
          iters: number | null
          latency_ms: number | null
          model: string | null
          output: string | null
          path: string | null
          prompt_tokens: number | null
          status: string | null
          tools_used: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity?: Json | null
          cached_tokens?: number | null
          completion_tokens?: number | null
          conversation_id?: string | null
          created_at?: string
          deferred?: boolean | null
          error?: string | null
          id?: string
          input?: Json | null
          iters?: number | null
          latency_ms?: number | null
          model?: string | null
          output?: string | null
          path?: string | null
          prompt_tokens?: number | null
          status?: string | null
          tools_used?: Json | null
          user_id: string
        }
        Update: {
          activity?: Json | null
          cached_tokens?: number | null
          completion_tokens?: number | null
          conversation_id?: string | null
          created_at?: string
          deferred?: boolean | null
          error?: string | null
          id?: string
          input?: Json | null
          iters?: number | null
          latency_ms?: number | null
          model?: string | null
          output?: string | null
          path?: string | null
          prompt_tokens?: number | null
          status?: string | null
          tools_used?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      bo_ai_agents: {
        Row: {
          approval_mode: string
          category: string
          config: NonNullable<Json>
          created_at: string
          cron_schedule: string | null
          description: string | null
          enabled: boolean
          fail_count: number
          id: string
          last_run_at: string | null
          name: string
          slug: string
          success_count: number
          system_prompt: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_mode?: string
          category: string
          config?: NonNullable<Json>
          created_at?: string
          cron_schedule?: string | null
          description?: string | null
          enabled?: boolean
          fail_count?: number
          id?: string
          last_run_at?: string | null
          name: string
          slug: string
          success_count?: number
          system_prompt: string
          updated_at?: string
        }
        Update: {
          approval_mode?: string
          category?: string
          config?: NonNullable<Json>
          created_at?: string
          cron_schedule?: string | null
          description?: string | null
          enabled?: boolean
          fail_count?: number
          id?: string
          last_run_at?: string | null
          name?: string
          slug?: string
          success_count?: number
          system_prompt?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_ai_personalization: {
        Row: {
          about: string | null
          active_persona_id: string | null
          ai_traits: string | null
          call_name: string | null
          created_at: string | null
          custom_instructions: string | null
          id: string
          interests: string[]
          language_style: string
          preferred_tier: string
          profession: string | null
          tone_creativity: number
          tone_formality: number
          tone_verbosity: number
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          active_persona_id?: string | null
          ai_traits?: string | null
          call_name?: string | null
          created_at?: string | null
          custom_instructions?: string | null
          id?: string
          interests?: string[]
          language_style?: string
          preferred_tier?: string
          profession?: string | null
          tone_creativity?: number
          tone_formality?: number
          tone_verbosity?: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          about?: string | null
          active_persona_id?: string | null
          ai_traits?: string | null
          call_name?: string | null
          created_at?: string | null
          custom_instructions?: string | null
          id?: string
          interests?: string[]
          language_style?: string
          preferred_tier?: string
          profession?: string | null
          tone_creativity?: number
          tone_formality?: number
          tone_verbosity?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_ai_project_files: {
        Row: {
          content: string
          created_at: string
          id: string
          path: string
          project_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          path: string
          project_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          path?: string
          project_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_ai_project_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          project_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          project_id: string
          role: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          project_id?: string
          role?: string
        }
        Relationships: []
      }
      bo_ai_project_snapshots: {
        Row: {
          created_at: string
          created_by: string | null
          file_count: number
          files: NonNullable<Json>
          id: string
          label: string | null
          project_id: string
          total_bytes: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_count?: number
          files?: NonNullable<Json>
          id?: string
          label?: string | null
          project_id: string
          total_bytes?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_count?: number
          files?: NonNullable<Json>
          id?: string
          label?: string | null
          project_id?: string
          total_bytes?: number
          user_id?: string | null
        }
        Relationships: []
      }
      bo_ai_project_usage: {
        Row: {
          action: string
          completion_tokens: number
          created_at: string
          duration_ms: number
          id: string
          mc_cost: number
          model: string | null
          project_id: string
          prompt_tokens: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string
          completion_tokens?: number
          created_at?: string
          duration_ms?: number
          id?: string
          mc_cost?: number
          model?: string | null
          project_id: string
          prompt_tokens?: number
          user_id?: string | null
        }
        Update: {
          action?: string
          completion_tokens?: number
          created_at?: string
          duration_ms?: number
          id?: string
          mc_cost?: number
          model?: string | null
          project_id?: string
          prompt_tokens?: number
          user_id?: string | null
        }
        Relationships: []
      }
      bo_alibaba_keys: {
        Row: {
          api_key: string
          category: string
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          category: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          api_key?: string
          category?: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_alibaba_video_models: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          metadata: Json | null
          model_id_api: string | null
          name: string | null
          provider: string | null
          slug: string
          sort_order: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          model_id_api?: string | null
          name?: string | null
          provider?: string | null
          slug: string
          sort_order?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          model_id_api?: string | null
          name?: string | null
          provider?: string | null
          slug?: string
          sort_order?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      bo_anonymous_chat_usage: {
        Row: {
          fingerprint_hash: string
          id: string
          ip_hash: string
          used_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          fingerprint_hash: string
          id?: string
          ip_hash: string
          used_at?: string
          user_agent?: string | null
        }
        Update: {
          fingerprint_hash?: string
          id?: string
          ip_hash?: string
          used_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      bo_api_keys: {
        Row: {
          api_key: string
          block_reason: string | null
          cooldown_until: string | null
          created_at: string | null
          credit_limit_usd: number
          credit_used_usd: number
          error_count: number | null
          id: string
          is_active: boolean | null
          is_blocked: boolean | null
          label: string | null
          last_error_at: string | null
          last_used_at: string | null
          provider_meta: NonNullable<Json>
          service: string
          usage_count: number | null
        }
        ComputedFields: never
        Insert: {
          api_key: string
          block_reason?: string | null
          cooldown_until?: string | null
          created_at?: string | null
          credit_limit_usd?: number
          credit_used_usd?: number
          error_count?: number | null
          id?: string
          is_active?: boolean | null
          is_blocked?: boolean | null
          label?: string | null
          last_error_at?: string | null
          last_used_at?: string | null
          provider_meta?: NonNullable<Json>
          service: string
          usage_count?: number | null
        }
        Update: {
          api_key?: string
          block_reason?: string | null
          cooldown_until?: string | null
          created_at?: string | null
          credit_limit_usd?: number
          credit_used_usd?: number
          error_count?: number | null
          id?: string
          is_active?: boolean | null
          is_blocked?: boolean | null
          label?: string | null
          last_error_at?: string | null
          last_used_at?: string | null
          provider_meta?: NonNullable<Json>
          service?: string
          usage_count?: number | null
        }
        Relationships: []
      }
      bo_apify_keys: {
        Row: {
          api_key: string
          balance_usd: number | null
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          notes: string | null
          spent_usd: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          balance_usd?: number | null
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          spent_usd?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          api_key?: string
          balance_usd?: number | null
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          spent_usd?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_app_kv: {
        Row: {
          created_at: string
          id: string
          key: string
          project_id: string
          updated_at: string
          user_id: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          project_id: string
          updated_at?: string
          user_id: string
          value?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          project_id?: string
          updated_at?: string
          user_id?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      bo_app_updates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          media_type: string | null
          media_url: string | null
          published: boolean | null
          published_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          media_type?: string | null
          media_url?: string | null
          published?: boolean | null
          published_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          media_type?: string | null
          media_url?: string | null
          published?: boolean | null
          published_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_appsumo_licenses: {
        Row: {
          activated_at: string | null
          activation_email: string | null
          created_at: string
          event: string | null
          id: string
          invoiced_at: string | null
          license_id: string | null
          license_key: string
          plan_id: string | null
          product_id: string | null
          raw: Json | null
          status: string
          tier: number | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activation_email?: string | null
          created_at?: string
          event?: string | null
          id?: string
          invoiced_at?: string | null
          license_id?: string | null
          license_key: string
          plan_id?: string | null
          product_id?: string | null
          raw?: Json | null
          status?: string
          tier?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          activated_at?: string | null
          activation_email?: string | null
          created_at?: string
          event?: string | null
          id?: string
          invoiced_at?: string | null
          license_id?: string | null
          license_key?: string
          plan_id?: string | null
          product_id?: string | null
          raw?: Json | null
          status?: string
          tier?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_appsumo_oauth_states: {
        Row: {
          created_at: string
          redirect_to: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          redirect_to?: string | null
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          redirect_to?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_attachment_chunks: {
        Row: {
          chunk_index: number
          content: string
          conversation_id: string | null
          created_at: string
          embedding: Json | null
          file_name: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chunk_index?: number
          content: string
          conversation_id?: string | null
          created_at?: string
          embedding?: Json | null
          file_name?: string | null
          id?: string
          user_id: string
        }
        Update: {
          chunk_index?: number
          content?: string
          conversation_id?: string | null
          created_at?: string
          embedding?: Json | null
          file_name?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_background_jobs: {
        Row: {
          attempt: number
          checkpoint: NonNullable<Json>
          clarify: Json | null
          conversation_id: string | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          input: NonNullable<Json>
          kind: string
          last_heartbeat_at: string
          max_attempts: number
          message_id: string | null
          meta: NonNullable<Json>
          next_run_at: string | null
          output: NonNullable<Json>
          phase: string | null
          progress: number
          provider_errors: NonNullable<Json>
          resumable: boolean
          runner: string | null
          status: string
          status_text: string | null
          stream_text: string
          tokens_used: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          checkpoint?: NonNullable<Json>
          clarify?: Json | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          input?: NonNullable<Json>
          kind: string
          last_heartbeat_at?: string
          max_attempts?: number
          message_id?: string | null
          meta?: NonNullable<Json>
          next_run_at?: string | null
          output?: NonNullable<Json>
          phase?: string | null
          progress?: number
          provider_errors?: NonNullable<Json>
          resumable?: boolean
          runner?: string | null
          status?: string
          status_text?: string | null
          stream_text?: string
          tokens_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          attempt?: number
          checkpoint?: NonNullable<Json>
          clarify?: Json | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          input?: NonNullable<Json>
          kind?: string
          last_heartbeat_at?: string
          max_attempts?: number
          message_id?: string | null
          meta?: NonNullable<Json>
          next_run_at?: string | null
          output?: NonNullable<Json>
          phase?: string | null
          progress?: number
          provider_errors?: NonNullable<Json>
          resumable?: boolean
          runner?: string | null
          status?: string
          status_text?: string | null
          stream_text?: string
          tokens_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_billing_audit_log: {
        Row: {
          actor_role: string
          actor_user_id: string | null
          column_name: string
          entity_id: string
          id: string
          new_value: string | null
          occurred_at: string
          old_value: string | null
          reason: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          actor_role: string
          actor_user_id?: string | null
          column_name: string
          entity_id: string
          id?: string
          new_value?: string | null
          occurred_at?: string
          old_value?: string | null
          reason?: string | null
          table_name: string
        }
        Update: {
          actor_role?: string
          actor_user_id?: string | null
          column_name?: string
          entity_id?: string
          id?: string
          new_value?: string | null
          occurred_at?: string
          old_value?: string | null
          reason?: string | null
          table_name?: string
        }
        Relationships: []
      }
      bo_billing_skus: {
        Row: {
          active: boolean
          amount_egp: number
          amount_usd: number | null
          created_at: string
          credits: number
          display_name: string
          interval: string | null
          kind: string
          plan_key: string | null
          sku: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_egp: number
          amount_usd?: number | null
          created_at?: string
          credits?: number
          display_name: string
          interval?: string | null
          kind: string
          plan_key?: string | null
          sku: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_egp?: number
          amount_usd?: number | null
          created_at?: string
          credits?: number
          display_name?: string
          interval?: string | null
          kind?: string
          plan_key?: string | null
          sku?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      bo_blog_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      bo_blog_posts: {
        Row: {
          ai_agent_id: string | null
          author_name: string
          category: string | null
          content_html: string | null
          content_md: string
          created_at: string
          excerpt: string | null
          faq: Json | null
          hero_image_url: string | null
          id: string
          is_original: boolean
          jsonld: Json | null
          keywords: string[] | null
          language: string
          meta_description: string | null
          published_at: string | null
          reading_minutes: number | null
          slug: string
          status: string
          tags: string[] | null
          title: string
          translation_group_id: string | null
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          ai_agent_id?: string | null
          author_name?: string
          category?: string | null
          content_html?: string | null
          content_md: string
          created_at?: string
          excerpt?: string | null
          faq?: Json | null
          hero_image_url?: string | null
          id?: string
          is_original?: boolean
          jsonld?: Json | null
          keywords?: string[] | null
          language?: string
          meta_description?: string | null
          published_at?: string | null
          reading_minutes?: number | null
          slug: string
          status?: string
          tags?: string[] | null
          title: string
          translation_group_id?: string | null
          updated_at?: string
          views?: number
        }
        Update: {
          ai_agent_id?: string | null
          author_name?: string
          category?: string | null
          content_html?: string | null
          content_md?: string
          created_at?: string
          excerpt?: string | null
          faq?: Json | null
          hero_image_url?: string | null
          id?: string
          is_original?: boolean
          jsonld?: Json | null
          keywords?: string[] | null
          language?: string
          meta_description?: string | null
          published_at?: string | null
          reading_minutes?: number | null
          slug?: string
          status?: string
          tags?: string[] | null
          title?: string
          translation_group_id?: string | null
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      bo_blog_topic_queue: {
        Row: {
          angle: string | null
          created_at: string
          done_at: string | null
          error: string | null
          id: string
          language: string
          picked_at: string | null
          priority: number
          requested_by: string | null
          result_post_id: string | null
          source: string
          status: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          angle?: string | null
          created_at?: string
          done_at?: string | null
          error?: string | null
          id?: string
          language?: string
          picked_at?: string | null
          priority?: number
          requested_by?: string | null
          result_post_id?: string | null
          source?: string
          status?: string
          topic: string
        }
        Update: {
          angle?: string | null
          created_at?: string
          done_at?: string | null
          error?: string | null
          id?: string
          language?: string
          picked_at?: string | null
          priority?: number
          requested_by?: string | null
          result_post_id?: string | null
          source?: string
          status?: string
          topic?: string
        }
        Relationships: []
      }
      bo_books: {
        Row: {
          content: Json | null
          cover_url: string | null
          created_at: string
          credits_used: number | null
          id: string
          language: string
          outline: Json | null
          pages_count: number
          pdf_url: string | null
          status: string
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: Json | null
          cover_url?: string | null
          created_at?: string
          credits_used?: number | null
          id?: string
          language?: string
          outline?: Json | null
          pages_count?: number
          pdf_url?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: Json | null
          cover_url?: string | null
          created_at?: string
          credits_used?: number | null
          id?: string
          language?: string
          outline?: Json | null
          pages_count?: number
          pdf_url?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_bot_pending_actions: {
        Row: {
          action: string
          chat_id: number
          created_at: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          chat_id: number
          created_at?: string
          payload?: NonNullable<Json>
        }
        Update: {
          action?: string
          chat_id?: number
          created_at?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      bo_brave_keys: {
        Row: {
          api_key: string
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          monthly_quota: number | null
          notes: string | null
          status: string
          updated_at: string
          used_this_month: number
        }
        ComputedFields: never
        Insert: {
          api_key: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          monthly_quota?: number | null
          notes?: string | null
          status?: string
          updated_at?: string
          used_this_month?: number
        }
        Update: {
          api_key?: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          monthly_quota?: number | null
          notes?: string | null
          status?: string
          updated_at?: string
          used_this_month?: number
        }
        Relationships: []
      }
      bo_browser_use_keys: {
        Row: {
          api_key: string
          cooldown_until: string | null
          created_at: string
          failure_count: number | null
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          notes: string | null
          priority: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number | null
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          priority?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          api_key?: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number | null
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          priority?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_bundle_entitlement_events: {
        Row: {
          event_id: string
          payload_hash: string
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          payload_hash: string
          processed_at?: string
        }
        Update: {
          event_id?: string
          payload_hash?: string
          processed_at?: string
        }
        Relationships: []
      }
      bo_bundle_entitlements: {
        Row: {
          cancel_at_period_end: boolean
          canonical_tier: string
          current_period_end: string | null
          source_product: string
          source_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          canonical_tier: string
          current_period_end?: string | null
          source_product: string
          source_subscription_id?: string | null
          status: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          cancel_at_period_end?: boolean
          canonical_tier?: string
          current_period_end?: string | null
          source_product?: string
          source_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      bo_bundle_links: {
        Row: {
          bo_user_id: string
          ceyo_user_id: string
          linked_at: string
          verified_email: string | null
        }
        ComputedFields: never
        Insert: {
          bo_user_id: string
          ceyo_user_id: string
          linked_at?: string
          verified_email?: string | null
        }
        Update: {
          bo_user_id?: string
          ceyo_user_id?: string
          linked_at?: string
          verified_email?: string | null
        }
        Relationships: []
      }
      bo_bundle_outbox: {
        Row: {
          attempts: number
          created_at: string
          event_type: string
          id: string
          last_error: string | null
          next_retry_at: string
          payload: NonNullable<Json>
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          event_type: string
          id?: string
          last_error?: string | null
          next_retry_at?: string
          payload: NonNullable<Json>
          sent_at?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          event_type?: string
          id?: string
          last_error?: string | null
          next_retry_at?: string
          payload?: NonNullable<Json>
          sent_at?: string | null
        }
        Relationships: []
      }
      bo_calendar_connections: {
        Row: {
          access_token: string | null
          calendar_email: string | null
          created_at: string
          id: string
          provider: string
          refresh_token: string | null
          status: string
          token_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          calendar_email?: string | null
          created_at?: string
          id?: string
          provider?: string
          refresh_token?: string | null
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string | null
          calendar_email?: string | null
          created_at?: string
          id?: string
          provider?: string
          refresh_token?: string | null
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_chat_citations: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          index_num: number
          message_id: string | null
          snippet: string | null
          source_type: string | null
          title: string | null
          url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          index_num: number
          message_id?: string | null
          snippet?: string | null
          source_type?: string | null
          title?: string | null
          url?: string | null
          user_id?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          index_num?: number
          message_id?: string | null
          snippet?: string | null
          source_type?: string | null
          title?: string | null
          url?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_chat_followups: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          message_id: string | null
          questions: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          questions?: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          questions?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: []
      }
      bo_chat_interaction_events: {
        Row: {
          conversation_id: string | null
          created_at: string
          event_type: string
          id: string
          message_id: string | null
          metadata: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          message_id?: string | null
          metadata?: NonNullable<Json>
          user_id: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          message_id?: string | null
          metadata?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      bo_chat_models: {
        Row: {
          capabilities: NonNullable<Json>
          context_window: number
          created_at: string
          display_name: string
          display_order: number
          id: string
          is_active: boolean
          is_default: boolean
          max_output: number | null
          model_id: string
          price_in_per_1m: number | null
          price_out_per_1m: number | null
          provider: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capabilities?: NonNullable<Json>
          context_window: number
          created_at?: string
          display_name: string
          display_order?: number
          id?: string
          is_active?: boolean
          is_default?: boolean
          max_output?: number | null
          model_id: string
          price_in_per_1m?: number | null
          price_out_per_1m?: number | null
          provider?: string
          tier?: string
          updated_at?: string
        }
        Update: {
          capabilities?: NonNullable<Json>
          context_window?: number
          created_at?: string
          display_name?: string
          display_order?: number
          id?: string
          is_active?: boolean
          is_default?: boolean
          max_output?: number | null
          model_id?: string
          price_in_per_1m?: number | null
          price_out_per_1m?: number | null
          provider?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_chat_router_logs: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          latency_ms: number | null
          routed: NonNullable<Json>
          user_id: string | null
          user_text: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          latency_ms?: number | null
          routed?: NonNullable<Json>
          user_id?: string | null
          user_text?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          latency_ms?: number | null
          routed?: NonNullable<Json>
          user_id?: string | null
          user_text?: string | null
        }
        Relationships: []
      }
      bo_chat_semantic_cache: {
        Row: {
          created_at: string
          expires_at: string
          hits: number
          id: string
          model: string | null
          query_embedding: Json | null
          query_hash: string
          query_text: string
          response: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          hits?: number
          id?: string
          model?: string | null
          query_embedding?: Json | null
          query_hash: string
          query_text: string
          response: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          hits?: number
          id?: string
          model?: string | null
          query_embedding?: Json | null
          query_hash?: string
          query_text?: string
          response?: string
        }
        Relationships: []
      }
      bo_chat_stream_buffers: {
        Row: {
          content: string
          conversation_id: string | null
          created_at: string
          done: boolean
          id: string
          interrupted: boolean
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          conversation_id?: string | null
          created_at?: string
          done?: boolean
          id: string
          interrupted?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          content?: string
          conversation_id?: string | null
          created_at?: string
          done?: boolean
          id?: string
          interrupted?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_clerk_links: {
        Row: {
          clerk_user_id: string
          created_at: string
          email: string | null
          id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          clerk_user_id: string
          created_at?: string
          email?: string | null
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          clerk_user_id?: string
          created_at?: string
          email?: string | null
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_cloud_browser_settings: {
        Row: {
          allow_downloads: boolean | null
          created_at: string
          id: string
          keep_signed_in: boolean | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          allow_downloads?: boolean | null
          created_at?: string
          id?: string
          keep_signed_in?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          allow_downloads?: boolean | null
          created_at?: string
          id?: string
          keep_signed_in?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_composio_auth_configs: {
        Row: {
          app_slug: string
          auth_config_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          app_slug: string
          auth_config_id: string
          created_at?: string
        }
        Update: {
          app_slug?: string
          auth_config_id?: string
          created_at?: string
        }
        Relationships: []
      }
      bo_composio_connections: {
        Row: {
          app_slug: string
          connected_account_id: string
          created_at: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_slug: string
          connected_account_id: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_slug?: string
          connected_account_id?: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_computer_events: {
        Row: {
          created_at: string
          detail: string | null
          duration: number | null
          id: string
          kind: string | null
          screenshot_url: string | null
          task_id: string | null
          title: string | null
          url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          duration?: number | null
          id?: string
          kind?: string | null
          screenshot_url?: string | null
          task_id?: string | null
          title?: string | null
          url?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          duration?: number | null
          id?: string
          kind?: string | null
          screenshot_url?: string | null
          task_id?: string | null
          title?: string | null
          url?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_computer_memory: {
        Row: {
          content: string | null
          conversation_id: string | null
          created_at: string
          id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          content?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_computer_tasks: {
        Row: {
          conversation_id: string | null
          created_at: string
          error: string | null
          files: Json | null
          id: string
          key_id: string | null
          message_id: string | null
          progress: number | null
          prompt: string | null
          provider_key_ref: string | null
          provider_session_id: string | null
          provider_task_id: string | null
          result_text: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          files?: Json | null
          id?: string
          key_id?: string | null
          message_id?: string | null
          progress?: number | null
          prompt?: string | null
          provider_key_ref?: string | null
          provider_session_id?: string | null
          provider_task_id?: string | null
          result_text?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          files?: Json | null
          id?: string
          key_id?: string | null
          message_id?: string | null
          progress?: number | null
          prompt?: string | null
          provider_key_ref?: string | null
          provider_session_id?: string | null
          provider_task_id?: string | null
          result_text?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_contact_submissions: {
        Row: {
          ai_reply: string | null
          created_at: string
          email: string
          form_type: string
          id: string
          message: string
          name: string
          reply_sent: boolean
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          ai_reply?: string | null
          created_at?: string
          email: string
          form_type?: string
          id?: string
          message: string
          name: string
          reply_sent?: boolean
          subject?: string | null
        }
        Update: {
          ai_reply?: string | null
          created_at?: string
          email?: string
          form_type?: string
          id?: string
          message?: string
          name?: string
          reply_sent?: boolean
          subject?: string | null
        }
        Relationships: []
      }
      bo_conversation_invites: {
        Row: {
          accepted_by: string | null
          conversation_id: string
          created_at: string
          expires_at: string
          id: string
          invite_email: string | null
          invite_token: string
          invited_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_by?: string | null
          conversation_id: string
          created_at?: string
          expires_at?: string
          id?: string
          invite_email?: string | null
          invite_token?: string
          invited_by: string
          status?: string
        }
        Update: {
          accepted_by?: string | null
          conversation_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          invite_email?: string | null
          invite_token?: string
          invited_by?: string
          status?: string
        }
        Relationships: []
      }
      bo_conversation_members: {
        Row: {
          conversation_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_conversation_summaries: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          key_points: NonNullable<Json>
          last_message_at: string | null
          metadata: NonNullable<Json>
          summary: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          key_points?: NonNullable<Json>
          last_message_at?: string | null
          metadata?: NonNullable<Json>
          summary: string
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          key_points?: NonNullable<Json>
          last_message_at?: string | null
          metadata?: NonNullable<Json>
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_conversations: {
        Row: {
          created_at: string
          id: string
          is_pinned: boolean
          is_shared: boolean | null
          mode: string
          model: string | null
          pinned_at: string | null
          share_id: string | null
          title: string
          ui_state: NonNullable<Json>
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_pinned?: boolean
          is_shared?: boolean | null
          mode?: string
          model?: string | null
          pinned_at?: string | null
          share_id?: string | null
          title?: string
          ui_state?: NonNullable<Json>
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_pinned?: boolean
          is_shared?: boolean | null
          mode?: string
          model?: string | null
          pinned_at?: string | null
          share_id?: string | null
          title?: string
          ui_state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_daily_free_usage: {
        Row: {
          created_at: string
          feature: string
          id: string
          usage_count: number
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature?: string
          id?: string
          usage_count?: number
          usage_date?: string
          user_id: string
        }
        Update: {
          created_at?: string
          feature?: string
          id?: string
          usage_count?: number
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_daily_promo_slots: {
        Row: {
          claimed_count: number
          created_at: string
          date: string
          total_slots: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          claimed_count?: number
          created_at?: string
          date?: string
          total_slots?: number
          updated_at?: string
        }
        Update: {
          claimed_count?: number
          created_at?: string
          date?: string
          total_slots?: number
          updated_at?: string
        }
        Relationships: []
      }
      bo_dead_letter_jobs: {
        Row: {
          attempts: number
          enqueued_at: string
          id: string
          input: Json | null
          kind: string | null
          last_error: string | null
          notified_admin_at: string | null
          original_id: string
          provider_errors: Json | null
          resolution: string | null
          resolved_at: string | null
          runner: string | null
          source_table: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          enqueued_at?: string
          id?: string
          input?: Json | null
          kind?: string | null
          last_error?: string | null
          notified_admin_at?: string | null
          original_id: string
          provider_errors?: Json | null
          resolution?: string | null
          resolved_at?: string | null
          runner?: string | null
          source_table: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          enqueued_at?: string
          id?: string
          input?: Json | null
          kind?: string | null
          last_error?: string | null
          notified_admin_at?: string | null
          original_id?: string
          provider_errors?: Json | null
          resolution?: string | null
          resolved_at?: string | null
          runner?: string | null
          source_table?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_dev_deploys: {
        Row: {
          commit: string | null
          created_at: string
          deploy_url: string | null
          error: string | null
          id: string
          project_id: string | null
          run_id: string | null
          screenshot_url: string | null
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          commit?: string | null
          created_at?: string
          deploy_url?: string | null
          error?: string | null
          id?: string
          project_id?: string | null
          run_id?: string | null
          screenshot_url?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          commit?: string | null
          created_at?: string
          deploy_url?: string | null
          error?: string | null
          id?: string
          project_id?: string | null
          run_id?: string | null
          screenshot_url?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_dev_events: {
        Row: {
          created_at: string
          id: string
          payload: Json | null
          run_id: string | null
          title: string | null
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          payload?: Json | null
          run_id?: string | null
          title?: string | null
          type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          payload?: Json | null
          run_id?: string | null
          title?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_dev_projects: {
        Row: {
          conversation_id: string | null
          created_at: string
          deploy_url: string | null
          deployed_commit: string | null
          github_repo: string | null
          head_commit: string | null
          id: string
          name: string | null
          preview_url: string | null
          repo_id: string | null
          screenshot_url: string | null
          status: string
          template: string | null
          updated_at: string
          user_id: string | null
          vm_id: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          deploy_url?: string | null
          deployed_commit?: string | null
          github_repo?: string | null
          head_commit?: string | null
          id?: string
          name?: string | null
          preview_url?: string | null
          repo_id?: string | null
          screenshot_url?: string | null
          status?: string
          template?: string | null
          updated_at?: string
          user_id?: string | null
          vm_id?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          deploy_url?: string | null
          deployed_commit?: string | null
          github_repo?: string | null
          head_commit?: string | null
          id?: string
          name?: string | null
          preview_url?: string | null
          repo_id?: string | null
          screenshot_url?: string | null
          status?: string
          template?: string | null
          updated_at?: string
          user_id?: string | null
          vm_id?: string | null
        }
        Relationships: []
      }
      bo_dev_runs: {
        Row: {
          allow_deploy: boolean | null
          conversation_id: string | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          intent: string | null
          last_heartbeat_at: string | null
          message_id: string | null
          metadata: Json | null
          project_id: string | null
          prompt: string | null
          status: string
          user_id: string | null
          vm_id: string | null
        }
        ComputedFields: never
        Insert: {
          allow_deploy?: boolean | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          intent?: string | null
          last_heartbeat_at?: string | null
          message_id?: string | null
          metadata?: Json | null
          project_id?: string | null
          prompt?: string | null
          status?: string
          user_id?: string | null
          vm_id?: string | null
        }
        Update: {
          allow_deploy?: boolean | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          intent?: string | null
          last_heartbeat_at?: string | null
          message_id?: string | null
          metadata?: Json | null
          project_id?: string | null
          prompt?: string | null
          status?: string
          user_id?: string | null
          vm_id?: string | null
        }
        Relationships: []
      }
      bo_dev_tasks: {
        Row: {
          created_at: string
          id: string
          position: number | null
          result: string | null
          run_id: string | null
          status: string
          title: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          position?: number | null
          result?: string | null
          run_id?: string | null
          status?: string
          title?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          position?: number | null
          result?: string | null
          run_id?: string | null
          status?: string
          title?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_document_premium_usage: {
        Row: {
          id: string
          kind: string | null
          template_id: string | null
          used_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind?: string | null
          template_id?: string | null
          used_at?: string
          user_id: string
        }
        Update: {
          id?: string
          kind?: string | null
          template_id?: string | null
          used_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_document_template_images: {
        Row: {
          created_at: string
          image_url: string
          source: string
          template_id: string
          updated_at: string
          uploaded_by_chat_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          image_url: string
          source?: string
          template_id: string
          updated_at?: string
          uploaded_by_chat_id?: number | null
        }
        Update: {
          created_at?: string
          image_url?: string
          source?: string
          template_id?: string
          updated_at?: string
          uploaded_by_chat_id?: number | null
        }
        Relationships: []
      }
      bo_document_templates: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          kind: string
          name: string
          preview_url: string | null
          sort_order: number
          structure: NonNullable<Json>
          style: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id: string
          kind: string
          name: string
          preview_url?: string | null
          sort_order?: number
          structure?: NonNullable<Json>
          style?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          name?: string
          preview_url?: string | null
          sort_order?: number
          structure?: NonNullable<Json>
          style?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      bo_dodo_orders: {
        Row: {
          amount: number
          created_at: string
          credits: number
          currency: string
          dodo_payment_id: string | null
          dodo_subscription_id: string | null
          id: string
          order_id: string
          plan: string | null
          raw: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credits?: number
          currency?: string
          dodo_payment_id?: string | null
          dodo_subscription_id?: string | null
          id?: string
          order_id: string
          plan?: string | null
          raw?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          credits?: number
          currency?: string
          dodo_payment_id?: string | null
          dodo_subscription_id?: string | null
          id?: string
          order_id?: string
          plan?: string | null
          raw?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_dodo_products: {
        Row: {
          active: boolean
          created_at: string
          id: string
          interval: string
          product_id: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          interval: string
          product_id: string
          tier: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          interval?: string
          product_id?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_e2b_executions: {
        Row: {
          conversation_id: string | null
          created_at: string
          credits_used: number | null
          duration_ms: number | null
          error: string | null
          files: Json | null
          id: string
          input: NonNullable<Json>
          kind: string
          language: string | null
          result: Json | null
          status: string
          stderr: string | null
          stdout: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          credits_used?: number | null
          duration_ms?: number | null
          error?: string | null
          files?: Json | null
          id?: string
          input?: NonNullable<Json>
          kind: string
          language?: string | null
          result?: Json | null
          status?: string
          stderr?: string | null
          stdout?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          credits_used?: number | null
          duration_ms?: number | null
          error?: string | null
          files?: Json | null
          id?: string
          input?: NonNullable<Json>
          kind?: string
          language?: string | null
          result?: Json | null
          status?: string
          stderr?: string | null
          stdout?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_e2b_keys: {
        Row: {
          api_key: string
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          notes: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_key: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          api_key?: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_edge_audit_log: {
        Row: {
          action: string
          created_at: string
          endpoint: string
          id: string
          ip_hash: string | null
          metadata: Json | null
          status: number | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          endpoint: string
          id?: string
          ip_hash?: string | null
          metadata?: Json | null
          status?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          endpoint?: string
          id?: string
          ip_hash?: string | null
          metadata?: Json | null
          status?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_edge_rate_limits: {
        Row: {
          count: number
          created_at: string
          endpoint: string
          id: string
          identifier: string
          updated_at: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          created_at?: string
          endpoint: string
          id?: string
          identifier: string
          updated_at?: string
          window_start?: string
        }
        Update: {
          count?: number
          created_at?: string
          endpoint?: string
          id?: string
          identifier?: string
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      bo_email_logs: {
        Row: {
          created_at: string
          id: string
          status: string
          subject: string
          to_email: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status?: string
          subject: string
          to_email: string
          type?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          subject?: string
          to_email?: string
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_focus_sessions: {
        Row: {
          actual_seconds: number
          completed: boolean
          created_at: string
          ended_at: string | null
          id: string
          planned_minutes: number
          status: string
          task_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_seconds?: number
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          id?: string
          planned_minutes?: number
          status?: string
          task_name: string
          user_id: string
        }
        Update: {
          actual_seconds?: number
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          id?: string
          planned_minutes?: number
          status?: string
          task_name?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_free_trial_usage: {
        Row: {
          created_at: string
          id: string
          last_used_at: string
          model_slug: string
          provider_pool: string
          used_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string
          model_slug: string
          provider_pool: string
          used_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string
          model_slug?: string
          provider_pool?: string
          used_count?: number
          user_id?: string
        }
        Relationships: []
      }
      bo_freestyle_keys: {
        Row: {
          api_key: string
          cooldown_until: string | null
          created_at: string
          failure_count: number | null
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          notes: string | null
          priority: number | null
          status: string
          success_count: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number | null
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          priority?: number | null
          status?: string
          success_count?: number | null
          updated_at?: string
        }
        Update: {
          api_key?: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number | null
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          priority?: number | null
          status?: string
          success_count?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      bo_generated_sites: {
        Row: {
          created_at: string
          error_message: string | null
          files: Json | null
          html_compiled: string | null
          id: string
          is_public: boolean
          jsx_code: string | null
          model_used: string | null
          preview_url: string | null
          progress: number
          prompt: string
          published_url: string | null
          share_slug: string | null
          status: string
          tasks: NonNullable<Json>
          title: string
          tokens_used: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          files?: Json | null
          html_compiled?: string | null
          id?: string
          is_public?: boolean
          jsx_code?: string | null
          model_used?: string | null
          preview_url?: string | null
          progress?: number
          prompt: string
          published_url?: string | null
          share_slug?: string | null
          status?: string
          tasks?: NonNullable<Json>
          title?: string
          tokens_used?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          files?: Json | null
          html_compiled?: string | null
          id?: string
          is_public?: boolean
          jsx_code?: string | null
          model_used?: string | null
          preview_url?: string | null
          progress?: number
          prompt?: string
          published_url?: string | null
          share_slug?: string | null
          status?: string
          tasks?: NonNullable<Json>
          title?: string
          tokens_used?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_generated_songs: {
        Row: {
          audio_url: string
          created_at: string | null
          duration_seconds: number | null
          id: string
          prompt: string
          status: string | null
          title: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_url: string
          created_at?: string | null
          duration_seconds?: number | null
          id?: string
          prompt: string
          status?: string | null
          title?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          audio_url?: string
          created_at?: string | null
          duration_seconds?: number | null
          id?: string
          prompt?: string
          status?: string | null
          title?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_generation_jobs: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          input_data: NonNullable<Json>
          job_type: string
          progress: number | null
          result_data: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          input_data?: NonNullable<Json>
          job_type?: string
          progress?: number | null
          result_data?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          input_data?: NonNullable<Json>
          job_type?: string
          progress?: number | null
          result_data?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_github_oauth_states: {
        Row: {
          created_at: string
          redirect_to: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          redirect_to?: string | null
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          redirect_to?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_headshot_templates: {
        Row: {
          created_at: string | null
          display_order: number | null
          gender: string | null
          id: string
          is_active: boolean | null
          name: string
          preview_url: string | null
          prompt: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          display_order?: number | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          preview_url?: string | null
          prompt: string
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          preview_url?: string | null
          prompt?: string
        }
        Relationships: []
      }
      bo_hitl_tool_approvals: {
        Row: {
          created_at: string
          decision: string
          id: string
          tool_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          id?: string
          tool_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          tool_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_i18n_sync_runs: {
        Row: {
          entries_scanned: number
          entries_skipped: number
          entries_translated: number
          errors: Json | null
          finished_at: string | null
          id: string
          namespace: string
          started_at: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          entries_scanned?: number
          entries_skipped?: number
          entries_translated?: number
          errors?: Json | null
          finished_at?: string | null
          id?: string
          namespace: string
          started_at?: string
          trigger?: string
        }
        Update: {
          entries_scanned?: number
          entries_skipped?: number
          entries_translated?: number
          errors?: Json | null
          finished_at?: string | null
          id?: string
          namespace?: string
          started_at?: string
          trigger?: string
        }
        Relationships: []
      }
      bo_i18n_translations: {
        Row: {
          created_at: string
          entry_key: string
          language: string
          namespace: string
          source_hash: string
          source_value: Json | null
          translated_value: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_key: string
          language: string
          namespace?: string
          source_hash: string
          source_value?: Json | null
          translated_value: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          entry_key?: string
          language?: string
          namespace?: string
          source_hash?: string
          source_value?: Json | null
          translated_value?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      bo_image_models: {
        Row: {
          api_version: string
          billing_mode: string
          created_at: string
          credits: number
          default_aspect: string
          default_resolution: string
          description: string | null
          display_name: string
          endpoint_image_to_image: string | null
          endpoint_multi_reference: string | null
          endpoint_text_to_image: string | null
          free_trial_count: number
          id: string
          is_active: boolean
          is_featured: boolean
          is_new: boolean
          is_premium: boolean
          max_input_images: number
          max_resolution: string | null
          model_id_api: string | null
          provider: string
          provider_pool: string | null
          slug: string
          sort_order: number
          supported_aspects: NonNullable<Json>
          supported_resolutions: NonNullable<Json>
          supports_image_editing: boolean
          supports_multi_image: boolean
          supports_text_rendering: boolean
          supports_vector_output: boolean
          thumbnail_url: string | null
          unit: string
          unit_cost_usd: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_version?: string
          billing_mode?: string
          created_at?: string
          credits?: number
          default_aspect?: string
          default_resolution?: string
          description?: string | null
          display_name: string
          endpoint_image_to_image?: string | null
          endpoint_multi_reference?: string | null
          endpoint_text_to_image?: string | null
          free_trial_count?: number
          id?: string
          is_active?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_premium?: boolean
          max_input_images?: number
          max_resolution?: string | null
          model_id_api?: string | null
          provider: string
          provider_pool?: string | null
          slug: string
          sort_order?: number
          supported_aspects?: NonNullable<Json>
          supported_resolutions?: NonNullable<Json>
          supports_image_editing?: boolean
          supports_multi_image?: boolean
          supports_text_rendering?: boolean
          supports_vector_output?: boolean
          thumbnail_url?: string | null
          unit?: string
          unit_cost_usd?: number
          updated_at?: string
        }
        Update: {
          api_version?: string
          billing_mode?: string
          created_at?: string
          credits?: number
          default_aspect?: string
          default_resolution?: string
          description?: string | null
          display_name?: string
          endpoint_image_to_image?: string | null
          endpoint_multi_reference?: string | null
          endpoint_text_to_image?: string | null
          free_trial_count?: number
          id?: string
          is_active?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_premium?: boolean
          max_input_images?: number
          max_resolution?: string | null
          model_id_api?: string | null
          provider?: string
          provider_pool?: string | null
          slug?: string
          sort_order?: number
          supported_aspects?: NonNullable<Json>
          supported_resolutions?: NonNullable<Json>
          supports_image_editing?: boolean
          supports_multi_image?: boolean
          supports_text_rendering?: boolean
          supports_vector_output?: boolean
          thumbnail_url?: string | null
          unit?: string
          unit_cost_usd?: number
          updated_at?: string
        }
        Relationships: []
      }
      bo_image_templates: {
        Row: {
          created_at: string
          display_order: number
          example_image_url: string | null
          id: string
          is_active: boolean
          name: string
          name_ar: string | null
          prompt: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          example_image_url?: string | null
          id?: string
          is_active?: boolean
          name: string
          name_ar?: string | null
          prompt: string
          type?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          example_image_url?: string | null
          id?: string
          is_active?: boolean
          name?: string
          name_ar?: string | null
          prompt?: string
          type?: string
        }
        Relationships: []
      }
      bo_kashier_orders: {
        Row: {
          amount: number
          created_at: string
          credits: number
          currency: string
          id: string
          kashier_ref: string | null
          method: string | null
          order_id: string
          plan: string | null
          raw: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credits?: number
          currency?: string
          id?: string
          kashier_ref?: string | null
          method?: string | null
          order_id: string
          plan?: string | null
          raw?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          credits?: number
          currency?: string
          id?: string
          kashier_ref?: string | null
          method?: string | null
          order_id?: string
          plan?: string | null
          raw?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_key_usage_log: {
        Row: {
          cost_usd: number | null
          created_at: string
          error_message: string | null
          id: string
          key_id: string | null
          model_id: string | null
          provider: string
          success: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number | null
          created_at?: string
          error_message?: string | null
          id?: string
          key_id?: string | null
          model_id?: string | null
          provider: string
          success: boolean
          user_id?: string | null
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          error_message?: string | null
          id?: string
          key_id?: string | null
          model_id?: string | null
          provider?: string
          success?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      bo_landing_page_prompts: {
        Row: {
          category: string
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_pro: boolean
          is_published: boolean
          media_type: string
          media_url: string
          name: string
          prompt: string
          slug: string | null
          thumbnail_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_pro?: boolean
          is_published?: boolean
          media_type?: string
          media_url: string
          name: string
          prompt: string
          slug?: string | null
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_pro?: boolean
          is_published?: boolean
          media_type?: string
          media_url?: string
          name?: string
          prompt?: string
          slug?: string | null
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bo_landing_page_prompts_public: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          is_pro: boolean | null
          is_published: boolean | null
          media_type: string | null
          media_url: string | null
          name: string | null
          slug: string | null
          thumbnail_url: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id: string
          is_pro?: boolean | null
          is_published?: boolean | null
          media_type?: string | null
          media_url?: string | null
          name?: string | null
          slug?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          is_pro?: boolean | null
          is_published?: boolean | null
          media_type?: string | null
          media_url?: string | null
          name?: string | null
          slug?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      bo_learn_profile: {
        Row: {
          analogy_style: string | null
          created_at: string
          interests: string[] | null
          level: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analogy_style?: string | null
          created_at?: string
          interests?: string[] | null
          level?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          analogy_style?: string | null
          created_at?: string
          interests?: string[] | null
          level?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_learn_sessions: {
        Row: {
          conversation_id: string | null
          created_at: string
          duration_min: number | null
          id: string
          mastered_topics: Json | null
          questions_correct: number | null
          questions_total: number | null
          topic: string | null
          user_id: string
          weak_topics: Json | null
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          duration_min?: number | null
          id?: string
          mastered_topics?: Json | null
          questions_correct?: number | null
          questions_total?: number | null
          topic?: string | null
          user_id: string
          weak_topics?: Json | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          duration_min?: number | null
          id?: string
          mastered_topics?: Json | null
          questions_correct?: number | null
          questions_total?: number | null
          topic?: string | null
          user_id?: string
          weak_topics?: Json | null
        }
        Relationships: []
      }
      bo_local_device_commands: {
        Row: {
          created_at: string
          device_id: string | null
          error: string | null
          id: string
          kind: string
          origin: string | null
          payload: Json | null
          result: Json | null
          status: string
          summary: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          error?: string | null
          id?: string
          kind: string
          origin?: string | null
          payload?: Json | null
          result?: Json | null
          status?: string
          summary?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_id?: string | null
          error?: string | null
          id?: string
          kind?: string
          origin?: string | null
          payload?: Json | null
          result?: Json | null
          status?: string
          summary?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_local_devices: {
        Row: {
          agent_version: string | null
          allowlist: Json | null
          capabilities: Json | null
          created_at: string
          hostname: string | null
          id: string
          last_seen_at: string | null
          name: string
          os: string | null
          pair_code: string | null
          pair_expires_at: string | null
          permission_mode: string | null
          status: string
          token_hash: string | null
          updated_at: string
          user_id: string | null
          work_dir: string | null
        }
        ComputedFields: never
        Insert: {
          agent_version?: string | null
          allowlist?: Json | null
          capabilities?: Json | null
          created_at?: string
          hostname?: string | null
          id?: string
          last_seen_at?: string | null
          name?: string
          os?: string | null
          pair_code?: string | null
          pair_expires_at?: string | null
          permission_mode?: string | null
          status?: string
          token_hash?: string | null
          updated_at?: string
          user_id?: string | null
          work_dir?: string | null
        }
        Update: {
          agent_version?: string | null
          allowlist?: Json | null
          capabilities?: Json | null
          created_at?: string
          hostname?: string | null
          id?: string
          last_seen_at?: string | null
          name?: string
          os?: string | null
          pair_code?: string | null
          pair_expires_at?: string | null
          permission_mode?: string | null
          status?: string
          token_hash?: string | null
          updated_at?: string
          user_id?: string | null
          work_dir?: string | null
        }
        Relationships: []
      }
      bo_long_run_events: {
        Row: {
          action: string | null
          created_at: string
          detail: string | null
          event_type: string | null
          id: string
          metadata: Json | null
          progress: number | null
          run_id: string | null
          screenshot_url: string | null
          status: string | null
          step_id: string | null
          summary: string | null
          title: string | null
          tool: string | null
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          created_at?: string
          detail?: string | null
          event_type?: string | null
          id?: string
          metadata?: Json | null
          progress?: number | null
          run_id?: string | null
          screenshot_url?: string | null
          status?: string | null
          step_id?: string | null
          summary?: string | null
          title?: string | null
          tool?: string | null
          type?: string
          user_id?: string | null
        }
        Update: {
          action?: string | null
          created_at?: string
          detail?: string | null
          event_type?: string | null
          id?: string
          metadata?: Json | null
          progress?: number | null
          run_id?: string | null
          screenshot_url?: string | null
          status?: string | null
          step_id?: string | null
          summary?: string | null
          title?: string | null
          tool?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_long_runs: {
        Row: {
          auto_continue_allowed: boolean | null
          auto_continue_at: string | null
          awaiting_plan_ack: boolean | null
          budget_ms: number | null
          conversation_id: string | null
          created_at: string
          decide_failures: number | null
          error: string | null
          expires_at: string | null
          external_run_id: string | null
          failure_class: string | null
          goal: string
          id: string
          kind: string | null
          last_heartbeat_at: string | null
          last_tool_at: string | null
          live_view_url: string | null
          loop_strikes: number | null
          needs_input: boolean | null
          notified_at: string | null
          pending_guidance: Json | null
          pending_steering: Json | null
          phase: string | null
          plan_id: string | null
          provider: string | null
          review_round: number | null
          risk_level: string | null
          status: string
          status_text: string | null
          step_count: number | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auto_continue_allowed?: boolean | null
          auto_continue_at?: string | null
          awaiting_plan_ack?: boolean | null
          budget_ms?: number | null
          conversation_id?: string | null
          created_at?: string
          decide_failures?: number | null
          error?: string | null
          expires_at?: string | null
          external_run_id?: string | null
          failure_class?: string | null
          goal: string
          id?: string
          kind?: string | null
          last_heartbeat_at?: string | null
          last_tool_at?: string | null
          live_view_url?: string | null
          loop_strikes?: number | null
          needs_input?: boolean | null
          notified_at?: string | null
          pending_guidance?: Json | null
          pending_steering?: Json | null
          phase?: string | null
          plan_id?: string | null
          provider?: string | null
          review_round?: number | null
          risk_level?: string | null
          status?: string
          status_text?: string | null
          step_count?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          auto_continue_allowed?: boolean | null
          auto_continue_at?: string | null
          awaiting_plan_ack?: boolean | null
          budget_ms?: number | null
          conversation_id?: string | null
          created_at?: string
          decide_failures?: number | null
          error?: string | null
          expires_at?: string | null
          external_run_id?: string | null
          failure_class?: string | null
          goal?: string
          id?: string
          kind?: string | null
          last_heartbeat_at?: string | null
          last_tool_at?: string | null
          live_view_url?: string | null
          loop_strikes?: number | null
          needs_input?: boolean | null
          notified_at?: string | null
          pending_guidance?: Json | null
          pending_steering?: Json | null
          phase?: string | null
          plan_id?: string | null
          provider?: string | null
          review_round?: number | null
          risk_level?: string | null
          status?: string
          status_text?: string | null
          step_count?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_mail_messages: {
        Row: {
          body_html: string | null
          body_text: string | null
          created_at: string
          delivery_status: string | null
          direction: string
          external_message_id: string | null
          folder: string
          from_address: string | null
          from_name: string | null
          id: string
          is_read: boolean | null
          mailbox_id: string | null
          origin: string | null
          snippet: string | null
          spam_score: number | null
          subject: string | null
          to_address: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          delivery_status?: string | null
          direction?: string
          external_message_id?: string | null
          folder?: string
          from_address?: string | null
          from_name?: string | null
          id?: string
          is_read?: boolean | null
          mailbox_id?: string | null
          origin?: string | null
          snippet?: string | null
          spam_score?: number | null
          subject?: string | null
          to_address?: string | null
          user_id?: string | null
        }
        Update: {
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          delivery_status?: string | null
          direction?: string
          external_message_id?: string | null
          folder?: string
          from_address?: string | null
          from_name?: string | null
          id?: string
          is_read?: boolean | null
          mailbox_id?: string | null
          origin?: string | null
          snippet?: string | null
          spam_score?: number | null
          subject?: string | null
          to_address?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_mailboxes: {
        Row: {
          address: string
          created_at: string
          display_name: string | null
          external_enabled: boolean | null
          id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          display_name?: string | null
          external_enabled?: boolean | null
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string
          created_at?: string
          display_name?: string | null
          external_enabled?: boolean | null
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_manus_artifacts: {
        Row: {
          created_at: string
          id: string
          mime_type: string | null
          name: string | null
          path: string
          run_id: string
          size_bytes: number | null
          storage_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mime_type?: string | null
          name?: string | null
          path: string
          run_id: string
          size_bytes?: number | null
          storage_path?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string | null
          name?: string | null
          path?: string
          run_id?: string
          size_bytes?: number | null
          storage_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bo_manus_artifacts_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "bo_manus_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      bo_manus_keys: {
        Row: {
          api_key: string
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_key: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          api_key?: string
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_manus_runs: {
        Row: {
          conversation_id: string | null
          created_at: string
          cursor_seq: number
          error: string | null
          final_answer: string | null
          finished_at: string | null
          id: string
          last_polled_at: string | null
          max_steps: number
          prompt: string
          question: string | null
          run_dir: string | null
          run_token: string
          sandbox_id: string | null
          started_at: string | null
          status: string
          step_count: number
          template_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          cursor_seq?: number
          error?: string | null
          final_answer?: string | null
          finished_at?: string | null
          id?: string
          last_polled_at?: string | null
          max_steps?: number
          prompt: string
          question?: string | null
          run_dir?: string | null
          run_token?: string
          sandbox_id?: string | null
          started_at?: string | null
          status?: string
          step_count?: number
          template_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          cursor_seq?: number
          error?: string | null
          final_answer?: string | null
          finished_at?: string | null
          id?: string
          last_polled_at?: string | null
          max_steps?: number
          prompt?: string
          question?: string | null
          run_dir?: string | null
          run_token?: string
          sandbox_id?: string | null
          started_at?: string | null
          status?: string
          step_count?: number
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_manus_steps: {
        Row: {
          created_at: string
          id: string
          kind: string
          payload: NonNullable<Json>
          run_id: string
          seq: number
          step: number | null
          text: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          payload?: NonNullable<Json>
          run_id: string
          seq: number
          step?: number | null
          text?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          run_id?: string
          seq?: number
          step?: number | null
          text?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bo_manus_steps_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "bo_manus_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      bo_manus_tool_calls: {
        Row: {
          arguments: Json | null
          call_id: string | null
          created_at: string
          finished_at: string | null
          id: string
          name: string
          result: string | null
          run_id: string
          status: string
          step: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arguments?: Json | null
          call_id?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          name: string
          result?: string | null
          run_id: string
          status?: string
          step?: number | null
          user_id: string
        }
        Update: {
          arguments?: Json | null
          call_id?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          name?: string
          result?: string | null
          run_id?: string
          status?: string
          step?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bo_manus_tool_calls_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "bo_manus_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      bo_marketing_accounts: {
        Row: {
          campaign_id: string | null
          config: NonNullable<Json>
          created_at: string
          credentials: NonNullable<Json>
          display_name: string | null
          enabled: boolean
          handle: string | null
          id: string
          last_test_at: string | null
          last_test_error: string | null
          last_test_ok: boolean | null
          last_used_at: string | null
          platform: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          config?: NonNullable<Json>
          created_at?: string
          credentials?: NonNullable<Json>
          display_name?: string | null
          enabled?: boolean
          handle?: string | null
          id?: string
          last_test_at?: string | null
          last_test_error?: string | null
          last_test_ok?: boolean | null
          last_used_at?: string | null
          platform: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign_id?: string | null
          config?: NonNullable<Json>
          created_at?: string
          credentials?: NonNullable<Json>
          display_name?: string | null
          enabled?: boolean
          handle?: string | null
          id?: string
          last_test_at?: string | null
          last_test_error?: string | null
          last_test_ok?: boolean | null
          last_used_at?: string | null
          platform?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_marketing_ads: {
        Row: {
          aspect_ratio: string | null
          body_copy: string | null
          campaign_id: string
          color_mood: string | null
          created_at: string
          cta: string | null
          error: string | null
          headline: string
          id: string
          image_url: string | null
          platform: string | null
          status: string
          subheadline: string | null
          user_id: string
          visual_prompt: string
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string | null
          body_copy?: string | null
          campaign_id: string
          color_mood?: string | null
          created_at?: string
          cta?: string | null
          error?: string | null
          headline: string
          id?: string
          image_url?: string | null
          platform?: string | null
          status?: string
          subheadline?: string | null
          user_id: string
          visual_prompt: string
        }
        Update: {
          aspect_ratio?: string | null
          body_copy?: string | null
          campaign_id?: string
          color_mood?: string | null
          created_at?: string
          cta?: string | null
          error?: string | null
          headline?: string
          id?: string
          image_url?: string | null
          platform?: string | null
          status?: string
          subheadline?: string | null
          user_id?: string
          visual_prompt?: string
        }
        Relationships: []
      }
      bo_marketing_analytics: {
        Row: {
          account_id: string | null
          clicks: number | null
          comments: number | null
          external_id: string | null
          fetched_at: string
          id: string
          impressions: number | null
          likes: number | null
          platform: string
          post_id: string | null
          raw: NonNullable<Json>
          reshares: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          clicks?: number | null
          comments?: number | null
          external_id?: string | null
          fetched_at?: string
          id?: string
          impressions?: number | null
          likes?: number | null
          platform: string
          post_id?: string | null
          raw?: NonNullable<Json>
          reshares?: number | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          clicks?: number | null
          comments?: number | null
          external_id?: string | null
          fetched_at?: string
          id?: string
          impressions?: number | null
          likes?: number | null
          platform?: string
          post_id?: string | null
          raw?: NonNullable<Json>
          reshares?: number | null
          user_id?: string
        }
        Relationships: []
      }
      bo_marketing_campaigns: {
        Row: {
          active: boolean
          ai_model: string | null
          ai_prompt_template: string | null
          brief: NonNullable<Json>
          created_at: string
          goal: string | null
          hashtags: string[] | null
          id: string
          languages: string[] | null
          name: string
          product_description: string | null
          product_name: string | null
          schedule_cron: string | null
          target_audience: string | null
          tone: string | null
          topics: string[] | null
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          ai_model?: string | null
          ai_prompt_template?: string | null
          brief?: NonNullable<Json>
          created_at?: string
          goal?: string | null
          hashtags?: string[] | null
          id?: string
          languages?: string[] | null
          name: string
          product_description?: string | null
          product_name?: string | null
          schedule_cron?: string | null
          target_audience?: string | null
          tone?: string | null
          topics?: string[] | null
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          active?: boolean
          ai_model?: string | null
          ai_prompt_template?: string | null
          brief?: NonNullable<Json>
          created_at?: string
          goal?: string | null
          hashtags?: string[] | null
          id?: string
          languages?: string[] | null
          name?: string
          product_description?: string | null
          product_name?: string | null
          schedule_cron?: string | null
          target_audience?: string | null
          tone?: string | null
          topics?: string[] | null
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_marketing_platform_limits: {
        Row: {
          account_id: string | null
          count_day: number
          count_hour: number
          count_minute: number
          created_at: string
          id: string
          last_published_at: string | null
          platform: string
          updated_at: string
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          count_day?: number
          count_hour?: number
          count_minute?: number
          created_at?: string
          id?: string
          last_published_at?: string | null
          platform: string
          updated_at?: string
          user_id: string
          window_start?: string
        }
        Update: {
          account_id?: string | null
          count_day?: number
          count_hour?: number
          count_minute?: number
          created_at?: string
          id?: string
          last_published_at?: string | null
          platform?: string
          updated_at?: string
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      bo_marketing_posts: {
        Row: {
          ai_generated: boolean | null
          campaign_id: string | null
          content: string
          content_hash: string | null
          created_at: string
          hashtags: string[] | null
          id: string
          language: string | null
          media_urls: string[] | null
          platform_variants: NonNullable<Json>
          published_at: string | null
          scheduled_at: string | null
          status: string
          target_platforms: string[] | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean | null
          campaign_id?: string | null
          content: string
          content_hash?: string | null
          created_at?: string
          hashtags?: string[] | null
          id?: string
          language?: string | null
          media_urls?: string[] | null
          platform_variants?: NonNullable<Json>
          published_at?: string | null
          scheduled_at?: string | null
          status?: string
          target_platforms?: string[] | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_generated?: boolean | null
          campaign_id?: string | null
          content?: string
          content_hash?: string | null
          created_at?: string
          hashtags?: string[] | null
          id?: string
          language?: string | null
          media_urls?: string[] | null
          platform_variants?: NonNullable<Json>
          published_at?: string | null
          scheduled_at?: string | null
          status?: string
          target_platforms?: string[] | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_marketing_publish_log: {
        Row: {
          account_id: string | null
          created_at: string
          error: string | null
          external_id: string | null
          external_url: string | null
          id: string
          metrics: Json | null
          platform: string
          post_id: string | null
          success: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          error?: string | null
          external_id?: string | null
          external_url?: string | null
          id?: string
          metrics?: Json | null
          platform: string
          post_id?: string | null
          success?: boolean
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          error?: string | null
          external_id?: string | null
          external_url?: string | null
          id?: string
          metrics?: Json | null
          platform?: string
          post_id?: string | null
          success?: boolean
          user_id?: string
        }
        Relationships: []
      }
      bo_marketing_publish_queue: {
        Row: {
          account_id: string
          attempts: number
          completed_at: string | null
          created_at: string
          external_id: string | null
          external_url: string | null
          id: string
          last_error: string | null
          last_error_code: string | null
          max_attempts: number
          next_attempt_at: string
          platform: string
          post_id: string
          scheduled_at: string
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          attempts?: number
          completed_at?: string | null
          created_at?: string
          external_id?: string | null
          external_url?: string | null
          id?: string
          last_error?: string | null
          last_error_code?: string | null
          max_attempts?: number
          next_attempt_at?: string
          platform: string
          post_id: string
          scheduled_at?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          attempts?: number
          completed_at?: string | null
          created_at?: string
          external_id?: string | null
          external_url?: string | null
          id?: string
          last_error?: string | null
          last_error_code?: string | null
          max_attempts?: number
          next_attempt_at?: string
          platform?: string
          post_id?: string
          scheduled_at?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_mcp_call_log: {
        Row: {
          arguments: Json | null
          connection_id: string | null
          created_at: string
          duration_ms: number | null
          error: string | null
          id: string
          server_name: string | null
          status: string
          tool_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          arguments?: Json | null
          connection_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          server_name?: string | null
          status?: string
          tool_name?: string | null
          user_id?: string | null
        }
        Update: {
          arguments?: Json | null
          connection_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          server_name?: string | null
          status?: string
          tool_name?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_mcp_connections: {
        Row: {
          auth_headers: NonNullable<Json>
          auth_mode: string | null
          capabilities: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          last_error: string | null
          last_probed_at: string | null
          name: string
          oauth: NonNullable<Json>
          protocol_version: string | null
          state: string
          tool_names: string[]
          tool_schemas: NonNullable<Json>
          tools: NonNullable<Json>
          transport: string
          updated_at: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_headers?: NonNullable<Json>
          auth_mode?: string | null
          capabilities?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_probed_at?: string | null
          name: string
          oauth?: NonNullable<Json>
          protocol_version?: string | null
          state?: string
          tool_names?: string[]
          tool_schemas?: NonNullable<Json>
          tools?: NonNullable<Json>
          transport?: string
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          auth_headers?: NonNullable<Json>
          auth_mode?: string | null
          capabilities?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_probed_at?: string | null
          name?: string
          oauth?: NonNullable<Json>
          protocol_version?: string | null
          state?: string
          tool_names?: string[]
          tool_schemas?: NonNullable<Json>
          tools?: NonNullable<Json>
          transport?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_mcp_oauth_states: {
        Row: {
          code_verifier: string | null
          connection_id: string | null
          created_at: string
          id: string
          metadata: Json | null
          state: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code_verifier?: string | null
          connection_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          state: string
          user_id?: string | null
        }
        Update: {
          code_verifier?: string | null
          connection_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          state?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_mcp_tool_approvals: {
        Row: {
          connection_id: string | null
          created_at: string
          id: string
          scope: string
          tool_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          created_at?: string
          id?: string
          scope?: string
          tool_name: string
          user_id?: string | null
        }
        Update: {
          connection_id?: string | null
          created_at?: string
          id?: string
          scope?: string
          tool_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_media_assets: {
        Row: {
          cost_credits: number
          created_at: string
          duration_seconds: number | null
          height: number | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          model: string
          prompt: string | null
          provider: string
          public_url: string
          storage_path: string
          user_id: string
          width: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          cost_credits?: number
          created_at?: string
          duration_seconds?: number | null
          height?: number | null
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          model: string
          prompt?: string | null
          provider: string
          public_url: string
          storage_path: string
          user_id: string
          width?: number | null
          workspace_id?: string | null
        }
        Update: {
          cost_credits?: number
          created_at?: string
          duration_seconds?: number | null
          height?: number | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          model?: string
          prompt?: string | null
          provider?: string
          public_url?: string
          storage_path?: string
          user_id?: string
          width?: number | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_media_generation_log: {
        Row: {
          created_at: string
          duration_ms: number | null
          error_message: string | null
          id: string
          key_id: string | null
          kind: string
          model_id: string
          provider: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          key_id?: string | null
          kind: string
          model_id: string
          provider: string
          status: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          key_id?: string | null
          kind?: string
          model_id?: string
          provider?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_media_key_limits: {
        Row: {
          created_at: string
          id: string
          key_id: string
          max_uses: number
          model_id: string
          reset_period: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_id: string
          max_uses: number
          model_id: string
          reset_period?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          key_id?: string
          max_uses?: number
          model_id?: string
          reset_period?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_media_key_usage: {
        Row: {
          id: string
          key_id: string
          last_used_at: string | null
          model_id: string
          period_start: string
          used_count: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          key_id: string
          last_used_at?: string | null
          model_id: string
          period_start?: string
          used_count?: number
        }
        Update: {
          id?: string
          key_id?: string
          last_used_at?: string | null
          model_id?: string
          period_start?: string
          used_count?: number
        }
        Relationships: []
      }
      bo_media_page_prompts: {
        Row: {
          created_at: string
          created_by: string | null
          example_image_url: string | null
          id: string
          model_id: string | null
          page_slug: string
          position: number
          prompt_text: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          example_image_url?: string | null
          id?: string
          model_id?: string | null
          page_slug: string
          position?: number
          prompt_text: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          example_image_url?: string | null
          id?: string
          model_id?: string | null
          page_slug?: string
          position?: number
          prompt_text?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bo_media_provider_keys: {
        Row: {
          api_key: string
          created_at: string
          endpoint_host: string | null
          id: string
          label: string | null
          notes: string | null
          priority: number
          provider: string
          status: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_key: string
          created_at?: string
          endpoint_host?: string | null
          id?: string
          label?: string | null
          notes?: string | null
          priority?: number
          provider: string
          status?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          api_key?: string
          created_at?: string
          endpoint_host?: string | null
          id?: string
          label?: string | null
          notes?: string | null
          priority?: number
          provider?: string
          status?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_meeting_recordings: {
        Row: {
          action_items: Json | null
          audio_url: string | null
          created_at: string
          credits_used: number | null
          decisions: Json | null
          duration_minutes: number | null
          id: string
          key_points: Json | null
          meeting_id: string
          status: string
          summary: string | null
          transcript: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_items?: Json | null
          audio_url?: string | null
          created_at?: string
          credits_used?: number | null
          decisions?: Json | null
          duration_minutes?: number | null
          id?: string
          key_points?: Json | null
          meeting_id: string
          status?: string
          summary?: string | null
          transcript?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          action_items?: Json | null
          audio_url?: string | null
          created_at?: string
          credits_used?: number | null
          decisions?: Json | null
          duration_minutes?: number | null
          id?: string
          key_points?: Json | null
          meeting_id?: string
          status?: string
          summary?: string | null
          transcript?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_meetings: {
        Row: {
          bot_enabled: boolean
          bot_id: string | null
          calendar_event_id: string | null
          created_at: string
          end_time: string
          id: string
          meeting_url: string | null
          platform: string | null
          start_time: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_enabled?: boolean
          bot_id?: string | null
          calendar_event_id?: string | null
          created_at?: string
          end_time: string
          id?: string
          meeting_url?: string | null
          platform?: string | null
          start_time: string
          status?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_enabled?: boolean
          bot_id?: string | null
          calendar_event_id?: string | null
          created_at?: string
          end_time?: string
          id?: string
          meeting_url?: string | null
          platform?: string | null
          start_time?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_megsy_code_skills: {
        Row: {
          category: string
          content: string
          created_at: string
          enabled: boolean
          id: string
          sort_order: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content: string
          created_at?: string
          enabled?: boolean
          id?: string
          sort_order?: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          enabled?: boolean
          id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_memories: {
        Row: {
          created_at: string
          id: string
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      bo_message_feedback: {
        Row: {
          created_at: string
          id: string
          message_id: string
          project_id: string
          user_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          project_id: string
          user_id: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          project_id?: string
          user_id?: string
          value?: string
        }
        Relationships: []
      }
      bo_message_reactions: {
        Row: {
          conversation_id: string
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_message_reads: {
        Row: {
          conversation_id: string
          message_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          message_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          message_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          embedding: Json | null
          id: string
          images: string[] | null
          liked: boolean | null
          metadata: Json | null
          role: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          embedding?: Json | null
          id?: string
          images?: string[] | null
          liked?: boolean | null
          metadata?: Json | null
          role: string
          user_id?: string | null
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          embedding?: Json | null
          id?: string
          images?: string[] | null
          liked?: boolean | null
          metadata?: Json | null
          role?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_model_media: {
        Row: {
          created_at: string
          id: string
          media_type: string
          media_url: string
          model_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          media_type?: string
          media_url: string
          model_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          media_type?: string
          media_url?: string
          model_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_model_pricing: {
        Row: {
          badge: string | null
          created_at: string
          credits_per_unit: number | null
          enabled: boolean
          endpoint: string
          icon: string | null
          id: string
          in_price_per_m: number | null
          kind: string
          label: string
          max_credits: number | null
          metadata: NonNullable<Json>
          min_credits: number | null
          out_price_per_m: number | null
          provider: string
          sort_order: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          badge?: string | null
          created_at?: string
          credits_per_unit?: number | null
          enabled?: boolean
          endpoint: string
          icon?: string | null
          id: string
          in_price_per_m?: number | null
          kind: string
          label: string
          max_credits?: number | null
          metadata?: NonNullable<Json>
          min_credits?: number | null
          out_price_per_m?: number | null
          provider: string
          sort_order?: number
          unit: string
        }
        Update: {
          badge?: string | null
          created_at?: string
          credits_per_unit?: number | null
          enabled?: boolean
          endpoint?: string
          icon?: string | null
          id?: string
          in_price_per_m?: number | null
          kind?: string
          label?: string
          max_credits?: number | null
          metadata?: NonNullable<Json>
          min_credits?: number | null
          out_price_per_m?: number | null
          provider?: string
          sort_order?: number
          unit?: string
        }
        Relationships: []
      }
      bo_notification_preferences: {
        Row: {
          app_credits: boolean
          app_generation: boolean
          app_referral: boolean
          app_system: boolean
          created_at: string
          email_enabled: boolean
          email_low_balance: boolean
          email_newsletter: boolean
          email_transactions: boolean
          email_welcome: boolean
          id: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          app_credits?: boolean
          app_generation?: boolean
          app_referral?: boolean
          app_system?: boolean
          created_at?: string
          email_enabled?: boolean
          email_low_balance?: boolean
          email_newsletter?: boolean
          email_transactions?: boolean
          email_welcome?: boolean
          id?: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          app_credits?: boolean
          app_generation?: boolean
          app_referral?: boolean
          app_system?: boolean
          created_at?: string
          email_enabled?: boolean
          email_low_balance?: boolean
          email_newsletter?: boolean
          email_transactions?: boolean
          email_welcome?: boolean
          id?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          metadata: Json | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          metadata?: Json | null
          read?: boolean
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          metadata?: Json | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_oauth_clients: {
        Row: {
          client_id: string
          client_secret_hash: string
          created_at: string | null
          id: string
          is_public: boolean | null
          logo_url: string | null
          name: string
          redirect_uris: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_secret_hash: string
          created_at?: string | null
          id?: string
          is_public?: boolean | null
          logo_url?: string | null
          name: string
          redirect_uris?: string[]
          user_id: string
        }
        Update: {
          client_id?: string
          client_secret_hash?: string
          created_at?: string | null
          id?: string
          is_public?: boolean | null
          logo_url?: string | null
          name?: string
          redirect_uris?: string[]
          user_id?: string
        }
        Relationships: []
      }
      bo_oauth_codes: {
        Row: {
          client_id: string
          code: string
          created_at: string | null
          expires_at: string
          id: string
          redirect_uri: string
          scope: string | null
          used: boolean | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          code: string
          created_at?: string | null
          expires_at: string
          id?: string
          redirect_uri: string
          scope?: string | null
          used?: boolean | null
          user_id: string
        }
        Update: {
          client_id?: string
          code?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          redirect_uri?: string
          scope?: string | null
          used?: boolean | null
          user_id?: string
        }
        Relationships: []
      }
      bo_oauth_tokens: {
        Row: {
          access_token: string
          client_id: string
          created_at: string | null
          expires_at: string
          id: string
          scope: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          client_id: string
          created_at?: string | null
          expires_at: string
          id?: string
          scope?: string | null
          user_id: string
        }
        Update: {
          access_token?: string
          client_id?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          scope?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_operator_agent_messages: {
        Row: {
          agent: string
          content: string
          created_at: string
          id: string
          metadata: Json | null
          role: string
          run_id: string
        }
        ComputedFields: never
        Insert: {
          agent: string
          content: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
          run_id: string
        }
        Update: {
          agent?: string
          content?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
          run_id?: string
        }
        Relationships: []
      }
      bo_operator_artifacts: {
        Row: {
          content: string | null
          created_at: string
          id: string
          kind: string
          metadata: Json | null
          run_id: string
          step_id: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          kind: string
          metadata?: Json | null
          run_id: string
          step_id?: string | null
          url?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          kind?: string
          metadata?: Json | null
          run_id?: string
          step_id?: string | null
          url?: string | null
        }
        Relationships: []
      }
      bo_operator_audit_log: {
        Row: {
          action: string
          agent: string
          created_at: string
          error: string | null
          id: string
          payload: NonNullable<Json>
          result: Json | null
          run_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          agent: string
          created_at?: string
          error?: string | null
          id?: string
          payload?: NonNullable<Json>
          result?: Json | null
          run_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          agent?: string
          created_at?: string
          error?: string | null
          id?: string
          payload?: NonNullable<Json>
          result?: Json | null
          run_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_operator_dynamic_agents: {
        Row: {
          color: string
          created_at: string
          description: string | null
          icon: string | null
          id: string
          image_url: string | null
          key: string
          label: string
          last_used_at: string | null
          spawned_from_run_id: string | null
          system_prompt: string
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          key: string
          label: string
          last_used_at?: string | null
          spawned_from_run_id?: string | null
          system_prompt: string
          usage_count?: number
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          key?: string
          label?: string
          last_used_at?: string | null
          spawned_from_run_id?: string | null
          system_prompt?: string
          usage_count?: number
          user_id?: string
        }
        Relationships: []
      }
      bo_operator_memory: {
        Row: {
          category: string | null
          created_at: string
          fact: string
          id: string
          importance: number
          last_accessed_at: string | null
          source_run_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          fact: string
          id?: string
          importance?: number
          last_accessed_at?: string | null
          source_run_id?: string | null
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          fact?: string
          id?: string
          importance?: number
          last_accessed_at?: string | null
          source_run_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_operator_runs: {
        Row: {
          browser_session_id: string | null
          chat_response: string | null
          created_at: string
          current_phase: string | null
          error: string | null
          goal: string
          id: string
          last_tick_at: string | null
          live_view_url: string | null
          manus_cursor: string | null
          manus_task_id: string | null
          metadata: Json | null
          mode: string
          project_id: string | null
          published_url: string | null
          result: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser_session_id?: string | null
          chat_response?: string | null
          created_at?: string
          current_phase?: string | null
          error?: string | null
          goal: string
          id?: string
          last_tick_at?: string | null
          live_view_url?: string | null
          manus_cursor?: string | null
          manus_task_id?: string | null
          metadata?: Json | null
          mode?: string
          project_id?: string | null
          published_url?: string | null
          result?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          browser_session_id?: string | null
          chat_response?: string | null
          created_at?: string
          current_phase?: string | null
          error?: string | null
          goal?: string
          id?: string
          last_tick_at?: string | null
          live_view_url?: string | null
          manus_cursor?: string | null
          manus_task_id?: string | null
          metadata?: Json | null
          mode?: string
          project_id?: string | null
          published_url?: string | null
          result?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_operator_steps: {
        Row: {
          agent: string
          created_at: string
          description: string | null
          error: string | null
          finished_at: string | null
          id: string
          retries: number
          run_id: string
          started_at: string | null
          status: string
          step_no: number
          title: string
          tool: string | null
          tool_input: Json | null
          tool_output: Json | null
        }
        ComputedFields: never
        Insert: {
          agent?: string
          created_at?: string
          description?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          retries?: number
          run_id: string
          started_at?: string | null
          status?: string
          step_no: number
          title: string
          tool?: string | null
          tool_input?: Json | null
          tool_output?: Json | null
        }
        Update: {
          agent?: string
          created_at?: string
          description?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          retries?: number
          run_id?: string
          started_at?: string | null
          status?: string
          step_no?: number
          title?: string
          tool?: string | null
          tool_input?: Json | null
          tool_output?: Json | null
        }
        Relationships: []
      }
      bo_operator_user_settings: {
        Row: {
          allow_browser_automation: boolean
          allow_dynamic_agents: boolean
          allow_free_shell: boolean
          ask_before_anything: boolean
          ask_before_sensitive: boolean
          budget_cap_cents: number
          created_at: string
          max_parallel_agents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_browser_automation?: boolean
          allow_dynamic_agents?: boolean
          allow_free_shell?: boolean
          ask_before_anything?: boolean
          ask_before_sensitive?: boolean
          budget_cap_cents?: number
          created_at?: string
          max_parallel_agents?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_browser_automation?: boolean
          allow_dynamic_agents?: boolean
          allow_free_shell?: boolean
          ask_before_anything?: boolean
          ask_before_sensitive?: boolean
          budget_cap_cents?: number
          created_at?: string
          max_parallel_agents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_otp_codes: {
        Row: {
          code: string
          created_at: string
          email: string
          expires_at: string
          id: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          used?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          used?: boolean
        }
        Relationships: []
      }
      bo_page_views: {
        Row: {
          country: string | null
          duration_ms: number | null
          ended_at: string | null
          id: string
          path: string
          referrer: string | null
          session_id: string
          started_at: string
          user_agent: string | null
          user_id: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          duration_ms?: number | null
          ended_at?: string | null
          id?: string
          path: string
          referrer?: string | null
          session_id: string
          started_at?: string
          user_agent?: string | null
          user_id?: string | null
          visitor_id: string
        }
        Update: {
          country?: string | null
          duration_ms?: number | null
          ended_at?: string | null
          id?: string
          path?: string
          referrer?: string | null
          session_id?: string
          started_at?: string
          user_agent?: string | null
          user_id?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      bo_parallel_monitor_events: {
        Row: {
          citations: Json | null
          created_at: string
          event_type: string
          id: string
          monitor_id: string
          payload: NonNullable<Json>
          seen: boolean
          summary: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          citations?: Json | null
          created_at?: string
          event_type?: string
          id?: string
          monitor_id: string
          payload?: NonNullable<Json>
          seen?: boolean
          summary?: string | null
          user_id: string
        }
        Update: {
          citations?: Json | null
          created_at?: string
          event_type?: string
          id?: string
          monitor_id?: string
          payload?: NonNullable<Json>
          seen?: boolean
          summary?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_parallel_monitors: {
        Row: {
          config: Json | null
          conversation_id: string | null
          created_at: string
          event_count: number
          frequency: string | null
          id: string
          last_event_at: string | null
          objective: string
          parallel_monitor_id: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          config?: Json | null
          conversation_id?: string | null
          created_at?: string
          event_count?: number
          frequency?: string | null
          id?: string
          last_event_at?: string | null
          objective: string
          parallel_monitor_id?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          config?: Json | null
          conversation_id?: string | null
          created_at?: string
          event_count?: number
          frequency?: string | null
          id?: string
          last_event_at?: string | null
          objective?: string
          parallel_monitor_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_parallel_tasks: {
        Row: {
          citations: Json | null
          completed_at: string | null
          conversation_id: string | null
          created_at: string
          error: string | null
          id: string
          input: NonNullable<Json>
          message_id: string | null
          metadata: Json | null
          output: Json | null
          parallel_processor: string | null
          parallel_task_id: string | null
          status: string
          task_type: string
          updated_at: string
          user_id: string
          webhook_received_at: string | null
        }
        ComputedFields: never
        Insert: {
          citations?: Json | null
          completed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          input?: NonNullable<Json>
          message_id?: string | null
          metadata?: Json | null
          output?: Json | null
          parallel_processor?: string | null
          parallel_task_id?: string | null
          status?: string
          task_type: string
          updated_at?: string
          user_id: string
          webhook_received_at?: string | null
        }
        Update: {
          citations?: Json | null
          completed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          input?: NonNullable<Json>
          message_id?: string | null
          metadata?: Json | null
          output?: Json | null
          parallel_processor?: string | null
          parallel_task_id?: string | null
          status?: string
          task_type?: string
          updated_at?: string
          user_id?: string
          webhook_received_at?: string | null
        }
        Relationships: []
      }
      bo_payment_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          polar_event_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          polar_event_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          polar_event_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_pending_video_jobs: {
        Row: {
          api_key_id: string | null
          aspect_ratio: string | null
          created_at: string
          credits_charged: number
          duration_seconds: number | null
          end_frame_url: string | null
          error: string | null
          generation_id: string
          height: number | null
          id: string
          model_slug: string
          prompt: string | null
          provider: string
          refunded: boolean
          resolution: string | null
          start_frame_url: string | null
          status: string
          updated_at: string
          user_id: string
          video_url: string | null
          width: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_key_id?: string | null
          aspect_ratio?: string | null
          created_at?: string
          credits_charged?: number
          duration_seconds?: number | null
          end_frame_url?: string | null
          error?: string | null
          generation_id: string
          height?: number | null
          id?: string
          model_slug: string
          prompt?: string | null
          provider?: string
          refunded?: boolean
          resolution?: string | null
          start_frame_url?: string | null
          status?: string
          updated_at?: string
          user_id: string
          video_url?: string | null
          width?: number | null
          workspace_id?: string | null
        }
        Update: {
          api_key_id?: string | null
          aspect_ratio?: string | null
          created_at?: string
          credits_charged?: number
          duration_seconds?: number | null
          end_frame_url?: string | null
          error?: string | null
          generation_id?: string
          height?: number | null
          id?: string
          model_slug?: string
          prompt?: string | null
          provider?: string
          refunded?: boolean
          resolution?: string | null
          start_frame_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_url?: string | null
          width?: number | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_pipedream_accounts: {
        Row: {
          account_id: string
          account_name: string | null
          app_slug: string
          created_at: string
          external_user_id: string
          healthy: boolean | null
          id: string
          metadata: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          account_name?: string | null
          app_slug: string
          created_at?: string
          external_user_id: string
          healthy?: boolean | null
          id?: string
          metadata?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          account_name?: string | null
          app_slug?: string
          created_at?: string
          external_user_id?: string
          healthy?: boolean | null
          id?: string
          metadata?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_pipedream_tool_settings: {
        Row: {
          app_slug: string
          created_at: string
          enabled: boolean
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_slug: string
          created_at?: string
          enabled?: boolean
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_slug?: string
          created_at?: string
          enabled?: boolean
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_pptx_jobs: {
        Row: {
          created_at: string
          doc_type: string
          error: string | null
          file_name: string | null
          file_url: string | null
          id: string
          logs: Json | null
          prompt: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_type?: string
          error?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          logs?: Json | null
          prompt: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          doc_type?: string
          error?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          logs?: Json | null
          prompt?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_premium_image_usage: {
        Row: {
          day: string
          updated_at: string
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          updated_at?: string
          used?: number
          user_id: string
        }
        Update: {
          day?: string
          updated_at?: string
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      bo_premium_usage: {
        Row: {
          id: string
          template_id: string | null
          used_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          template_id?: string | null
          used_at?: string
          user_id: string
        }
        Update: {
          id?: string
          template_id?: string | null
          used_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_processed_orders: {
        Row: {
          created_at: string
          credits: number
          id: string
          plan: string | null
          polar_order_id: string
          product_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits: number
          id?: string
          plan?: string | null
          polar_order_id: string
          product_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          id?: string
          plan?: string | null
          polar_order_id?: string
          product_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_project_custom_domains: {
        Row: {
          created_at: string
          domain: string
          id: string
          project_id: string
          updated_at: string
          user_id: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain: string
          id?: string
          project_id: string
          updated_at?: string
          user_id: string
          verification_status?: string
        }
        Update: {
          created_at?: string
          domain?: string
          id?: string
          project_id?: string
          updated_at?: string
          user_id?: string
          verification_status?: string
        }
        Relationships: []
      }
      bo_project_drafts: {
        Row: {
          content: string
          created_at: string
          id: string
          project_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          project_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          project_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_project_versions: {
        Row: {
          created_at: string
          id: string
          message: string | null
          project_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          project_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          project_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_project_visits: {
        Row: {
          country: string | null
          created_at: string
          device: string | null
          id: string
          path: string
          project_id: string
          referrer: string | null
          ua_hash: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          path?: string
          project_id: string
          referrer?: string | null
          ua_hash?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          path?: string
          project_id?: string
          referrer?: string | null
          ua_hash?: string | null
        }
        Relationships: []
      }
      bo_projects: {
        Row: {
          created_at: string
          custom_domain: string | null
          description: string | null
          files_snapshot: Json | null
          github_repo: string | null
          id: string
          instructions: string | null
          linked_supabase_project_name: string | null
          linked_supabase_project_ref: string | null
          linked_supabase_url: string | null
          model_tier: string | null
          name: string
          preview_url: string | null
          publish_settings: NonNullable<Json>
          published_url: string | null
          status: string
          thumbnail_url: string | null
          updated_at: string
          user_id: string
          v0_chat_id: string | null
          v0_latest_version_id: string | null
          v0_project_id: string | null
          visibility: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_domain?: string | null
          description?: string | null
          files_snapshot?: Json | null
          github_repo?: string | null
          id?: string
          instructions?: string | null
          linked_supabase_project_name?: string | null
          linked_supabase_project_ref?: string | null
          linked_supabase_url?: string | null
          model_tier?: string | null
          name?: string
          preview_url?: string | null
          publish_settings?: NonNullable<Json>
          published_url?: string | null
          status?: string
          thumbnail_url?: string | null
          updated_at?: string
          user_id: string
          v0_chat_id?: string | null
          v0_latest_version_id?: string | null
          v0_project_id?: string | null
          visibility?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          custom_domain?: string | null
          description?: string | null
          files_snapshot?: Json | null
          github_repo?: string | null
          id?: string
          instructions?: string | null
          linked_supabase_project_name?: string | null
          linked_supabase_project_ref?: string | null
          linked_supabase_url?: string | null
          model_tier?: string | null
          name?: string
          preview_url?: string | null
          publish_settings?: NonNullable<Json>
          published_url?: string | null
          status?: string
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
          v0_chat_id?: string | null
          v0_latest_version_id?: string | null
          v0_project_id?: string | null
          visibility?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_promo_deadlines: {
        Row: {
          created_at: string
          deadline_at: string
          id: string
          promo_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deadline_at: string
          id?: string
          promo_key?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deadline_at?: string
          id?: string
          promo_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_provider_api_keys: {
        Row: {
          api_key: string
          cooldown_until: string | null
          created_at: string
          failure_count: number | null
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          notes: string | null
          provider: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number | null
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          provider: string
          status?: string
          updated_at?: string
        }
        Update: {
          api_key?: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number | null
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          notes?: string | null
          provider?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_provider_circuit_state: {
        Row: {
          failure_count: number
          id: string
          last_error: string | null
          opened_at: string | null
          reopens_at: string | null
          scope: string
          scope_id: string
          state: string
          success_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failure_count?: number
          id?: string
          last_error?: string | null
          opened_at?: string | null
          reopens_at?: string | null
          scope: string
          scope_id: string
          state?: string
          success_count?: number
          updated_at?: string
        }
        Update: {
          failure_count?: number
          id?: string
          last_error?: string | null
          opened_at?: string | null
          reopens_at?: string | null
          scope?: string
          scope_id?: string
          state?: string
          success_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      bo_push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_rate_limit_buckets: {
        Row: {
          blocked_until: string | null
          bucket: string
          count: number
          created_at: string
          hour_count: number
          hour_start: string
          id: string
          ip_hash: string | null
          updated_at: string
          user_id: string | null
          window_start: string
        }
        ComputedFields: never
        Insert: {
          blocked_until?: string | null
          bucket: string
          count?: number
          created_at?: string
          hour_count?: number
          hour_start?: string
          id?: string
          ip_hash?: string | null
          updated_at?: string
          user_id?: string | null
          window_start?: string
        }
        Update: {
          blocked_until?: string | null
          bucket?: string
          count?: number
          created_at?: string
          hour_count?: number
          hour_start?: string
          id?: string
          ip_hash?: string | null
          updated_at?: string
          user_id?: string | null
          window_start?: string
        }
        Relationships: []
      }
      bo_referral_clicks: {
        Row: {
          code: string
          converted_at: string | null
          converted_user_id: string | null
          country: string | null
          created_at: string
          id: string
          ip_hash: string | null
          landing_path: string | null
          referer: string | null
          referrer_user_id: string | null
          user_agent: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          converted_at?: string | null
          converted_user_id?: string | null
          country?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          landing_path?: string | null
          referer?: string | null
          referrer_user_id?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          code?: string
          converted_at?: string | null
          converted_user_id?: string | null
          country?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          landing_path?: string | null
          referer?: string | null
          referrer_user_id?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      bo_referral_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          referral_mode: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          referral_mode?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          referral_mode?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_referral_earnings: {
        Row: {
          amount: number
          available_at: string
          commission_pct: number | null
          created_at: string
          id: string
          net_revenue_cents: number | null
          period_start: string | null
          referred_id: string
          referrer_id: string
          source_action: string
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          available_at?: string
          commission_pct?: number | null
          created_at?: string
          id?: string
          net_revenue_cents?: number | null
          period_start?: string | null
          referred_id: string
          referrer_id: string
          source_action: string
          subscription_id?: string | null
        }
        Update: {
          amount?: number
          available_at?: string
          commission_pct?: number | null
          created_at?: string
          id?: string
          net_revenue_cents?: number | null
          period_start?: string | null
          referred_id?: string
          referrer_id?: string
          source_action?: string
          subscription_id?: string | null
        }
        Relationships: []
      }
      bo_referral_milestone_grants: {
        Row: {
          expires_at: string
          granted_at: string
          id: string
          milestone: number
          plan: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          granted_at?: string
          id?: string
          milestone?: number
          plan?: string
          user_id: string
        }
        Update: {
          expires_at?: string
          granted_at?: string
          id?: string
          milestone?: number
          plan?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_referral_tiers: {
        Row: {
          created_at: string
          id: string
          min_active_refs: number
          min_net_mrr_cents: number
          name: string
          rate_pct: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          min_active_refs?: number
          min_net_mrr_cents?: number
          name: string
          rate_pct: number
          sort_order: number
        }
        Update: {
          created_at?: string
          id?: string
          min_active_refs?: number
          min_net_mrr_cents?: number
          name?: string
          rate_pct?: number
          sort_order?: number
        }
        Relationships: []
      }
      bo_referrals: {
        Row: {
          created_at: string
          fingerprint_hash: string | null
          id: string
          ip_hash: string | null
          referral_code: string
          referred_id: string
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fingerprint_hash?: string | null
          id?: string
          ip_hash?: string | null
          referral_code: string
          referred_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          created_at?: string
          fingerprint_hash?: string | null
          id?: string
          ip_hash?: string | null
          referral_code?: string
          referred_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      bo_research_jobs: {
        Row: {
          approved_at: string | null
          attempt: number
          awaiting_approval: boolean
          checkpoint: NonNullable<Json>
          context_excerpts: Json | null
          conversation_id: string | null
          created_at: string
          depth: string
          duration_ms: number | null
          error: string | null
          finished_at: string | null
          id: string
          images: NonNullable<Json>
          language: string | null
          last_heartbeat_at: string | null
          max_attempts: number
          needs_images: boolean
          next_run_at: string | null
          outline: Json | null
          plan: NonNullable<Json>
          plan_goal: string | null
          plan_intro: string | null
          plan_ready: string | null
          progress: number
          provider_errors: NonNullable<Json>
          query: string
          report: string | null
          report_sections: Json | null
          resumable: boolean
          sources: NonNullable<Json>
          stage: string | null
          started_at: string | null
          status: string
          steps: NonNullable<Json>
          thinking: string | null
          unused_sources: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          attempt?: number
          awaiting_approval?: boolean
          checkpoint?: NonNullable<Json>
          context_excerpts?: Json | null
          conversation_id?: string | null
          created_at?: string
          depth?: string
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          images?: NonNullable<Json>
          language?: string | null
          last_heartbeat_at?: string | null
          max_attempts?: number
          needs_images?: boolean
          next_run_at?: string | null
          outline?: Json | null
          plan?: NonNullable<Json>
          plan_goal?: string | null
          plan_intro?: string | null
          plan_ready?: string | null
          progress?: number
          provider_errors?: NonNullable<Json>
          query: string
          report?: string | null
          report_sections?: Json | null
          resumable?: boolean
          sources?: NonNullable<Json>
          stage?: string | null
          started_at?: string | null
          status?: string
          steps?: NonNullable<Json>
          thinking?: string | null
          unused_sources?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          attempt?: number
          awaiting_approval?: boolean
          checkpoint?: NonNullable<Json>
          context_excerpts?: Json | null
          conversation_id?: string | null
          created_at?: string
          depth?: string
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          images?: NonNullable<Json>
          language?: string | null
          last_heartbeat_at?: string | null
          max_attempts?: number
          needs_images?: boolean
          next_run_at?: string | null
          outline?: Json | null
          plan?: NonNullable<Json>
          plan_goal?: string | null
          plan_intro?: string | null
          plan_ready?: string | null
          progress?: number
          provider_errors?: NonNullable<Json>
          query?: string
          report?: string | null
          report_sections?: Json | null
          resumable?: boolean
          sources?: NonNullable<Json>
          stage?: string | null
          started_at?: string | null
          status?: string
          steps?: NonNullable<Json>
          thinking?: string | null
          unused_sources?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_research_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          session_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          session_id?: string
        }
        Relationships: []
      }
      bo_research_reports: {
        Row: {
          created_at: string
          id: string
          images: NonNullable<Json>
          plan: NonNullable<Json>
          query: string
          report: string
          session_key: string
          share_token: string | null
          steps: NonNullable<Json>
          thinking: string | null
          unused_sources: NonNullable<Json>
          updated_at: string
          used_sources: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          images?: NonNullable<Json>
          plan?: NonNullable<Json>
          query: string
          report?: string
          session_key: string
          share_token?: string | null
          steps?: NonNullable<Json>
          thinking?: string | null
          unused_sources?: NonNullable<Json>
          updated_at?: string
          used_sources?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          images?: NonNullable<Json>
          plan?: NonNullable<Json>
          query?: string
          report?: string
          session_key?: string
          share_token?: string | null
          steps?: NonNullable<Json>
          thinking?: string | null
          unused_sources?: NonNullable<Json>
          updated_at?: string
          used_sources?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      bo_research_sessions: {
        Row: {
          created_at: string
          depth: string
          id: string
          plan: Json | null
          query: string
          report: string | null
          sources_count: number | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          depth?: string
          id?: string
          plan?: Json | null
          query: string
          report?: string | null
          sources_count?: number | null
          status?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          depth?: string
          id?: string
          plan?: Json | null
          query?: string
          report?: string | null
          sources_count?: number | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_research_sources: {
        Row: {
          created_at: string
          id: string
          reliability: string | null
          session_id: string
          snippet: string | null
          source_type: string
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reliability?: string | null
          session_id: string
          snippet?: string | null
          source_type?: string
          title: string
          url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          reliability?: string | null
          session_id?: string
          snippet?: string | null
          source_type?: string
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      bo_revenue_ledger: {
        Row: {
          created_at: string
          currency: string
          gross_amount: number
          id: string
          metadata: Json | null
          net_amount: number
          source: string | null
          subscription_id: string | null
          tax_amount: number
          tax_rate: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          gross_amount: number
          id?: string
          metadata?: Json | null
          net_amount: number
          source?: string | null
          subscription_id?: string | null
          tax_amount: number
          tax_rate?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          gross_amount?: number
          id?: string
          metadata?: Json | null
          net_amount?: number
          source?: string | null
          subscription_id?: string | null
          tax_amount?: number
          tax_rate?: number
          user_id?: string | null
        }
        Relationships: []
      }
      bo_reward_tasks: {
        Row: {
          action_type: string
          action_url: string | null
          active: boolean
          created_at: string
          description: string | null
          icon: string | null
          id: string
          reward_credits: number
          sort_order: number
          target_count: number
          task_key: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          action_url?: string | null
          active?: boolean
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          reward_credits?: number
          sort_order?: number
          target_count?: number
          task_key: string
          title: string
          updated_at?: string
        }
        Update: {
          action_type?: string
          action_url?: string | null
          active?: boolean
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          reward_credits?: number
          sort_order?: number
          target_count?: number
          task_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_rp_portal_settings: {
        Row: {
          created_at: string
          id: string
          notify_on_earning: boolean | null
          notify_on_signup: boolean | null
          payment_details: string | null
          payment_method: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notify_on_earning?: boolean | null
          notify_on_signup?: boolean | null
          payment_details?: string | null
          payment_method?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notify_on_earning?: boolean | null
          notify_on_signup?: boolean | null
          payment_details?: string | null
          payment_method?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_runbase_keys: {
        Row: {
          api_key: string
          balance_usd: number
          blocked_reason: string | null
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          spent_usd: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          balance_usd?: number
          blocked_reason?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          spent_usd?: number
          status?: string
          updated_at?: string
        }
        Update: {
          api_key?: string
          balance_usd?: number
          blocked_reason?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          spent_usd?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_scheduled_user_messages: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          last_run_at: string | null
          next_run_at: string | null
          prompt: string
          schedule_cron: string
          timezone: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          next_run_at?: string | null
          prompt: string
          schedule_cron?: string
          timezone?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          next_run_at?: string | null
          prompt?: string
          schedule_cron?: string
          timezone?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_security_audit_log: {
        Row: {
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          function_name: string | null
          id: string
          ip_hash: string | null
          provider: string | null
          severity: string
          target_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          function_name?: string | null
          id?: string
          ip_hash?: string | null
          provider?: string | null
          severity?: string
          target_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          function_name?: string | null
          id?: string
          ip_hash?: string | null
          provider?: string | null
          severity?: string
          target_id?: string | null
        }
        Relationships: []
      }
      bo_security_findings: {
        Row: {
          created_at: string
          description: string
          details: string
          fix_prompt: string
          id: string
          ignored_reason: string | null
          internal_id: string
          learn_more_url: string | null
          level: string
          project_id: string
          scan_id: string
          scanner_name: string
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          details?: string
          fix_prompt?: string
          id?: string
          ignored_reason?: string | null
          internal_id: string
          learn_more_url?: string | null
          level: string
          project_id: string
          scan_id: string
          scanner_name: string
          status?: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          details?: string
          fix_prompt?: string
          id?: string
          ignored_reason?: string | null
          internal_id?: string
          learn_more_url?: string | null
          level?: string
          project_id?: string
          scan_id?: string
          scanner_name?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_security_memory: {
        Row: {
          content: string
          project_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          project_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          project_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_security_scans: {
        Row: {
          completed_at: string | null
          created_at: string
          error_count: number
          id: string
          info_count: number
          project_id: string
          started_at: string
          status: string
          summary: NonNullable<Json>
          user_id: string
          warning_count: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_count?: number
          id?: string
          info_count?: number
          project_id: string
          started_at?: string
          status?: string
          summary?: NonNullable<Json>
          user_id: string
          warning_count?: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_count?: number
          id?: string
          info_count?: number
          project_id?: string
          started_at?: string
          status?: string
          summary?: NonNullable<Json>
          user_id?: string
          warning_count?: number
        }
        Relationships: []
      }
      bo_service_incidents: {
        Row: {
          created_at: string
          id: string
          message: string | null
          resolved_at: string | null
          service_name: string
          started_at: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          service_name: string
          started_at?: string
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          service_name?: string
          started_at?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      bo_service_keys: {
        Row: {
          banned_at: string | null
          created_at: string
          fail_count: number
          id: string
          key_cipher: string
          key_hint: string | null
          key_iv: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          provider: string
          status: string
          success_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banned_at?: string | null
          created_at?: string
          fail_count?: number
          id?: string
          key_cipher: string
          key_hint?: string | null
          key_iv: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          provider: string
          status?: string
          success_count?: number
          updated_at?: string
        }
        Update: {
          banned_at?: string | null
          created_at?: string
          fail_count?: number
          id?: string
          key_cipher?: string
          key_hint?: string | null
          key_iv?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          provider?: string
          status?: string
          success_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      bo_service_status: {
        Row: {
          checked_at: string
          error_message: string | null
          id: string
          response_time_ms: number | null
          service_name: string
          service_url: string
          status: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          error_message?: string | null
          id?: string
          response_time_ms?: number | null
          service_name: string
          service_url: string
          status?: string
        }
        Update: {
          checked_at?: string
          error_message?: string | null
          id?: string
          response_time_ms?: number | null
          service_name?: string
          service_url?: string
          status?: string
        }
        Relationships: []
      }
      bo_service_status_public: {
        Row: {
          checked_at: string | null
          response_time_ms: number | null
          service_name: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          response_time_ms?: number | null
          service_name?: string | null
          status?: string | null
        }
        Update: {
          checked_at?: string | null
          response_time_ms?: number | null
          service_name?: string | null
          status?: string | null
        }
        Relationships: []
      }
      bo_shopping_product_reports: {
        Row: {
          ai_report: string
          created_at: string
          currency: string
          id: string
          product_data: NonNullable<Json>
          product_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_report?: string
          created_at?: string
          currency?: string
          id?: string
          product_data?: NonNullable<Json>
          product_key: string
          user_id: string
        }
        Update: {
          ai_report?: string
          created_at?: string
          currency?: string
          id?: string
          product_data?: NonNullable<Json>
          product_key?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_showcase_items: {
        Row: {
          aspect_ratio: string
          category: string | null
          created_at: string
          display_order: number
          duration: string | null
          id: string
          is_trending: boolean
          kind: string
          media_type: string
          media_url: string
          model_id: string
          model_name: string
          prompt: string
          quality: string
          source: string | null
          style: string | null
          thumbnail_url: string | null
          trending_at: string | null
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string
          category?: string | null
          created_at?: string
          display_order?: number
          duration?: string | null
          id?: string
          is_trending?: boolean
          kind?: string
          media_type?: string
          media_url: string
          model_id?: string
          model_name?: string
          prompt?: string
          quality?: string
          source?: string | null
          style?: string | null
          thumbnail_url?: string | null
          trending_at?: string | null
        }
        Update: {
          aspect_ratio?: string
          category?: string | null
          created_at?: string
          display_order?: number
          duration?: string | null
          id?: string
          is_trending?: boolean
          kind?: string
          media_type?: string
          media_url?: string
          model_id?: string
          model_name?: string
          prompt?: string
          quality?: string
          source?: string | null
          style?: string | null
          thumbnail_url?: string | null
          trending_at?: string | null
        }
        Relationships: []
      }
      bo_skill_files: {
        Row: {
          created_at: string
          id: string
          mime_type: string
          path: string
          size_bytes: number
          skill_id: string
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mime_type?: string
          path: string
          size_bytes?: number
          skill_id: string
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string
          path?: string
          size_bytes?: number
          skill_id?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_skills: {
        Row: {
          body: string
          created_at: string
          description: string
          embedding: Json | null
          enabled_tools: string[]
          icon: string | null
          id: string
          instructions: string
          is_active: boolean
          is_enabled: boolean
          name: string
          preferred_model: string | null
          triggers: string[]
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          description?: string
          embedding?: Json | null
          enabled_tools?: string[]
          icon?: string | null
          id?: string
          instructions?: string
          is_active?: boolean
          is_enabled?: boolean
          name: string
          preferred_model?: string | null
          triggers?: string[]
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          description?: string
          embedding?: Json | null
          enabled_tools?: string[]
          icon?: string | null
          id?: string
          instructions?: string
          is_active?: boolean
          is_enabled?: boolean
          name?: string
          preferred_model?: string | null
          triggers?: string[]
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_slide_projects: {
        Row: {
          created_at: string
          id: string
          pptx_url: string | null
          slide_count: number
          slides_data: Json | null
          status: string
          style: string
          template_id: string | null
          title: string
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pptx_url?: string | null
          slide_count?: number
          slides_data?: Json | null
          status?: string
          style?: string
          template_id?: string | null
          title?: string
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pptx_url?: string | null
          slide_count?: number
          slides_data?: Json | null
          status?: string
          style?: string
          template_id?: string | null
          title?: string
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_slide_templates: {
        Row: {
          component_name: string | null
          created_at: string
          description: string | null
          display_order: number
          id: string
          image_url: string | null
          is_active: boolean
          name: string | null
          template_engine: string
          template_id: string
        }
        ComputedFields: never
        Insert: {
          component_name?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string | null
          template_engine?: string
          template_id: string
        }
        Update: {
          component_name?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string | null
          template_engine?: string
          template_id?: string
        }
        Relationships: []
      }
      bo_spreadsheet_projects: {
        Row: {
          created_at: string
          description: string | null
          file_url: string | null
          id: string
          sheet_data: Json | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          sheet_data?: Json | null
          status?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          sheet_data?: Json | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_status_subscribers: {
        Row: {
          channel: string
          contact: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          contact: string
          created_at?: string
          id?: string
        }
        Update: {
          channel?: string
          contact?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      bo_student_exams: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          difficulty: string
          duration_seconds: number
          id: string
          questions: NonNullable<Json>
          score: number
          subject: string
          topic: string | null
          total_questions: number
          user_id: string
          weak_areas: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          difficulty?: string
          duration_seconds?: number
          id?: string
          questions?: NonNullable<Json>
          score?: number
          subject: string
          topic?: string | null
          total_questions?: number
          user_id: string
          weak_areas?: NonNullable<Json>
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          difficulty?: string
          duration_seconds?: number
          id?: string
          questions?: NonNullable<Json>
          score?: number
          subject?: string
          topic?: string | null
          total_questions?: number
          user_id?: string
          weak_areas?: NonNullable<Json>
        }
        Relationships: []
      }
      bo_student_mistakes: {
        Row: {
          concept: string
          created_at: string
          id: string
          mistake_count: number
          mistake_type: string
          next_review_at: string
          resolved: boolean
          review_stage: number
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          concept: string
          created_at?: string
          id?: string
          mistake_count?: number
          mistake_type?: string
          next_review_at?: string
          resolved?: boolean
          review_stage?: number
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          concept?: string
          created_at?: string
          id?: string
          mistake_count?: number
          mistake_type?: string
          next_review_at?: string
          resolved?: boolean
          review_stage?: number
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_student_profiles: {
        Row: {
          age: number | null
          country: string | null
          created_at: string
          id: string
          learning_style: string | null
          native_language: string | null
          preferred_study_time: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          country?: string | null
          created_at?: string
          id?: string
          learning_style?: string | null
          native_language?: string | null
          preferred_study_time?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          age?: number | null
          country?: string | null
          created_at?: string
          id?: string
          learning_style?: string | null
          native_language?: string | null
          preferred_study_time?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_student_topics: {
        Row: {
          created_at: string
          curriculum_map: NonNullable<Json>
          id: string
          last_position: string | null
          last_studied_at: string | null
          level: string
          progress: number
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curriculum_map?: NonNullable<Json>
          id?: string
          last_position?: string | null
          last_studied_at?: string | null
          level?: string
          progress?: number
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          curriculum_map?: NonNullable<Json>
          id?: string
          last_position?: string | null
          last_studied_at?: string | null
          level?: string
          progress?: number
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_study_plans: {
        Row: {
          created_at: string
          exam_date: string | null
          hours_per_day: number
          id: string
          is_active: boolean
          level: string
          plan_content: string
          subjects: string
          tasks: NonNullable<Json>
          updated_at: string
          user_id: string
          weak_areas: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exam_date?: string | null
          hours_per_day?: number
          id?: string
          is_active?: boolean
          level?: string
          plan_content?: string
          subjects: string
          tasks?: NonNullable<Json>
          updated_at?: string
          user_id: string
          weak_areas?: string | null
        }
        Update: {
          created_at?: string
          exam_date?: string | null
          hours_per_day?: number
          id?: string
          is_active?: boolean
          level?: string
          plan_content?: string
          subjects?: string
          tasks?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          weak_areas?: string | null
        }
        Relationships: []
      }
      bo_supabase_oauth_states: {
        Row: {
          code_verifier: string | null
          created_at: string
          redirect_to: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_verifier?: string | null
          created_at?: string
          redirect_to?: string | null
          state: string
          user_id: string
        }
        Update: {
          code_verifier?: string | null
          created_at?: string
          redirect_to?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_system_skills: {
        Row: {
          body: string
          created_at: string
          description: string
          display_order: number
          embedding: Json | null
          enabled_tools: string[]
          icon: string | null
          id: string
          instructions: string
          is_active: boolean
          name: string
          preferred_model: string | null
          triggers: string[]
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          description?: string
          display_order?: number
          embedding?: Json | null
          enabled_tools?: string[]
          icon?: string | null
          id?: string
          instructions?: string
          is_active?: boolean
          name: string
          preferred_model?: string | null
          triggers?: string[]
        }
        Update: {
          body?: string
          created_at?: string
          description?: string
          display_order?: number
          embedding?: Json | null
          enabled_tools?: string[]
          icon?: string | null
          id?: string
          instructions?: string
          is_active?: boolean
          name?: string
          preferred_model?: string | null
          triggers?: string[]
        }
        Relationships: []
      }
      bo_telegram_media: {
        Row: {
          cached_until: string | null
          cached_url: string | null
          created_at: string
          duration: number | null
          fallback_path: string | null
          file_id: string
          file_unique_id: string | null
          height: number | null
          id: string
          kind: string | null
          metadata: Json | null
          mime_type: string | null
          original_filename: string | null
          size_bytes: number | null
          storage_provider: string
          thumbnail_file_id: string | null
          updated_at: string
          user_id: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          cached_until?: string | null
          cached_url?: string | null
          created_at?: string
          duration?: number | null
          fallback_path?: string | null
          file_id: string
          file_unique_id?: string | null
          height?: number | null
          id?: string
          kind?: string | null
          metadata?: Json | null
          mime_type?: string | null
          original_filename?: string | null
          size_bytes?: number | null
          storage_provider?: string
          thumbnail_file_id?: string | null
          updated_at?: string
          user_id?: string | null
          width?: number | null
        }
        Update: {
          cached_until?: string | null
          cached_url?: string | null
          created_at?: string
          duration?: number | null
          fallback_path?: string | null
          file_id?: string
          file_unique_id?: string | null
          height?: number | null
          id?: string
          kind?: string | null
          metadata?: Json | null
          mime_type?: string | null
          original_filename?: string | null
          size_bytes?: number | null
          storage_provider?: string
          thumbnail_file_id?: string | null
          updated_at?: string
          user_id?: string | null
          width?: number | null
        }
        Relationships: []
      }
      bo_template_images: {
        Row: {
          created_at: string
          image_url: string
          source: string
          template_id: string
          updated_at: string
          uploaded_by_chat_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          image_url: string
          source?: string
          template_id: string
          updated_at?: string
          uploaded_by_chat_id?: number | null
        }
        Update: {
          created_at?: string
          image_url?: string
          source?: string
          template_id?: string
          updated_at?: string
          uploaded_by_chat_id?: number | null
        }
        Relationships: []
      }
      bo_tool_landing_images: {
        Row: {
          description: string | null
          image_url: string | null
          tool_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          image_url?: string | null
          tool_id: string
          updated_at?: string | null
        }
        Update: {
          description?: string | null
          image_url?: string | null
          tool_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      bo_tool_templates: {
        Row: {
          created_at: string | null
          display_order: number | null
          gender: string | null
          id: string
          is_active: boolean | null
          name: string
          preview_url: string | null
          prompt: string | null
          tool_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          display_order?: number | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          preview_url?: string | null
          prompt?: string | null
          tool_id: string
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          preview_url?: string | null
          prompt?: string | null
          tool_id?: string
        }
        Relationships: []
      }
      bo_tts_voices: {
        Row: {
          created_at: string
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          preview_audio_url: string
          voice_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          preview_audio_url: string
          voice_id?: string | null
        }
        Update: {
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          preview_audio_url?: string
          voice_id?: string | null
        }
        Relationships: []
      }
      bo_user_api_apps: {
        Row: {
          app_id: string
          created_at: string
          display_name: string | null
          enabled: boolean | null
          id: string
          key_hint: string | null
          key_value: string | null
          logo_url: string | null
          spec: Json | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          app_id: string
          created_at?: string
          display_name?: string | null
          enabled?: boolean | null
          id?: string
          key_hint?: string | null
          key_value?: string | null
          logo_url?: string | null
          spec?: Json | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          app_id?: string
          created_at?: string
          display_name?: string | null
          enabled?: boolean | null
          id?: string
          key_hint?: string | null
          key_value?: string | null
          logo_url?: string | null
          spec?: Json | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_user_assets: {
        Row: {
          created_at: string
          height: number | null
          id: string
          kind: string
          mime_type: string | null
          original_filename: string | null
          public_url: string
          size_bytes: number | null
          storage_key: string
          user_id: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          mime_type?: string | null
          original_filename?: string | null
          public_url: string
          size_bytes?: number | null
          storage_key: string
          user_id: string
          width?: number | null
        }
        Update: {
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          mime_type?: string | null
          original_filename?: string | null
          public_url?: string
          size_bytes?: number | null
          storage_key?: string
          user_id?: string
          width?: number | null
        }
        Relationships: []
      }
      bo_user_chat_settings: {
        Row: {
          created_at: string
          custom_instructions: string | null
          enable_citations: boolean
          enable_followups: boolean
          enable_pii_redaction: boolean
          enable_semantic_cache: boolean
          learning_mode_default: boolean
          persona: string
          preferred_dialect: string | null
          preferred_language: string | null
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_instructions?: string | null
          enable_citations?: boolean
          enable_followups?: boolean
          enable_pii_redaction?: boolean
          enable_semantic_cache?: boolean
          learning_mode_default?: boolean
          persona?: string
          preferred_dialect?: string | null
          preferred_language?: string | null
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          custom_instructions?: string | null
          enable_citations?: boolean
          enable_followups?: boolean
          enable_pii_redaction?: boolean
          enable_semantic_cache?: boolean
          learning_mode_default?: boolean
          persona?: string
          preferred_dialect?: string | null
          preferred_language?: string | null
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_user_connector_state: {
        Row: {
          connector_id: string
          enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connector_id: string
          enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          connector_id?: string
          enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_drafts: {
        Row: {
          created_at: string
          draft_key: string
          id: string
          payload: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft_key: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          draft_key?: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_gallery: {
        Row: {
          created_at: string
          id: string
          image_url: string
          source_type: string
          template_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          source_type?: string
          template_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          source_type?: string
          template_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_user_github_connections: {
        Row: {
          access_token: string
          avatar_url: string | null
          created_at: string
          github_id: number | null
          github_login: string | null
          scope: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          avatar_url?: string | null
          created_at?: string
          github_id?: number | null
          github_login?: string | null
          scope?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          avatar_url?: string | null
          created_at?: string
          github_id?: number | null
          github_login?: string | null
          scope?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_integrations: {
        Row: {
          created_at: string
          email_address: string | null
          email_enabled: boolean
          telegram_chat_id: string | null
          telegram_username: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_address?: string | null
          email_enabled?: boolean
          telegram_chat_id?: string | null
          telegram_username?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_address?: string | null
          email_enabled?: boolean
          telegram_chat_id?: string | null
          telegram_username?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_knowledge: {
        Row: {
          content: string
          created_at: string
          enabled: boolean | null
          id: string
          name: string | null
          updated_at: string
          use_when: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          enabled?: boolean | null
          id?: string
          name?: string | null
          updated_at?: string
          use_when: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          enabled?: boolean | null
          id?: string
          name?: string | null
          updated_at?: string
          use_when?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_user_knowledge_graph: {
        Row: {
          confidence: number
          created_at: string
          entity: string
          entity_type: string
          id: string
          metadata: NonNullable<Json>
          relation: string | null
          source_message_id: string | null
          target_entity: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          entity: string
          entity_type: string
          id?: string
          metadata?: NonNullable<Json>
          relation?: string | null
          source_message_id?: string | null
          target_entity?: string | null
          user_id: string
        }
        Update: {
          confidence?: number
          created_at?: string
          entity?: string
          entity_type?: string
          id?: string
          metadata?: NonNullable<Json>
          relation?: string | null
          source_message_id?: string | null
          target_entity?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bo_user_memory_entries: {
        Row: {
          created_at: string
          embedding: Json | null
          id: string
          scope: string | null
          slot_key: string | null
          slot_type: string | null
          slot_value: Json | null
          summary: string | null
          title: string | null
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          embedding?: Json | null
          id?: string
          scope?: string | null
          slot_key?: string | null
          slot_type?: string | null
          slot_value?: Json | null
          summary?: string | null
          title?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          embedding?: Json | null
          id?: string
          scope?: string | null
          slot_key?: string | null
          slot_type?: string | null
          slot_value?: Json | null
          summary?: string | null
          title?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_user_memory_profiles: {
        Row: {
          account_summary: string | null
          created_at: string
          id: string
          preferences: NonNullable<Json>
          profile_snapshot: NonNullable<Json>
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_summary?: string | null
          created_at?: string
          id?: string
          preferences?: NonNullable<Json>
          profile_snapshot?: NonNullable<Json>
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          account_summary?: string | null
          created_at?: string
          id?: string
          preferences?: NonNullable<Json>
          profile_snapshot?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      bo_user_music_tracks: {
        Row: {
          created_at: string
          id: string
          name: string
          size_bytes: number | null
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          size_bytes?: number | null
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          size_bytes?: number | null
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_payment_methods: {
        Row: {
          admin_note: string | null
          created_at: string
          id: string
          instructions: string
          label: string
          method_type: string
          status: string
          telegram_message_id: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          id?: string
          instructions: string
          label: string
          method_type?: string
          status?: string
          telegram_message_id?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          id?: string
          instructions?: string
          label?: string
          method_type?: string
          status?: string
          telegram_message_id?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_personas: {
        Row: {
          avatar_emoji: string | null
          created_at: string
          description: string | null
          id: string
          is_favorite: boolean
          last_used_at: string | null
          name: string
          sort_order: number
          system_prompt: string
          tags: string[] | null
          temperature: number | null
          updated_at: string
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_emoji?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_favorite?: boolean
          last_used_at?: string | null
          name: string
          sort_order?: number
          system_prompt: string
          tags?: string[] | null
          temperature?: number | null
          updated_at?: string
          usage_count?: number
          user_id: string
        }
        Update: {
          avatar_emoji?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_favorite?: boolean
          last_used_at?: string | null
          name?: string
          sort_order?: number
          system_prompt?: string
          tags?: string[] | null
          temperature?: number | null
          updated_at?: string
          usage_count?: number
          user_id?: string
        }
        Relationships: []
      }
      bo_user_preferences: {
        Row: {
          active_workspace_id: string | null
          ai_personalization: NonNullable<Json>
          created_at: string
          customization: NonNullable<Json>
          language: string | null
          memory: NonNullable<Json>
          notification_settings: NonNullable<Json>
          page_settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_workspace_id?: string | null
          ai_personalization?: NonNullable<Json>
          created_at?: string
          customization?: NonNullable<Json>
          language?: string | null
          memory?: NonNullable<Json>
          notification_settings?: NonNullable<Json>
          page_settings?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          active_workspace_id?: string | null
          ai_personalization?: NonNullable<Json>
          created_at?: string
          customization?: NonNullable<Json>
          language?: string | null
          memory?: NonNullable<Json>
          notification_settings?: NonNullable<Json>
          page_settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_reward_tasks: {
        Row: {
          awarded_credits: number
          completed_at: string | null
          created_at: string
          id: string
          progress: number
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_credits?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          progress?: number
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          awarded_credits?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          progress?: number
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["bo_app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["bo_app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["bo_app_role"]
          user_id?: string
        }
        Relationships: []
      }
      bo_user_supabase_connections: {
        Row: {
          access_token: string
          account_email: string | null
          created_at: string
          expires_at: string
          id: string
          refresh_token: string
          scope: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          account_email?: string | null
          created_at?: string
          expires_at: string
          id?: string
          refresh_token: string
          scope?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          account_email?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          refresh_token?: string
          scope?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_v_referral_tier_progress: {
        Row: {
          active_refs: number | null
          current_rate_pct: number | null
          current_tier_id: string | null
          current_tier_name: string | null
          net_mrr_cents: number | null
          next_min_active_refs: number | null
          next_min_net_mrr_cents: number | null
          next_rate_pct: number | null
          next_tier_id: string | null
          next_tier_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active_refs?: number | null
          current_rate_pct?: number | null
          current_tier_id?: string | null
          current_tier_name?: string | null
          net_mrr_cents?: number | null
          next_min_active_refs?: number | null
          next_min_net_mrr_cents?: number | null
          next_rate_pct?: number | null
          next_tier_id?: string | null
          next_tier_name?: string | null
          user_id?: string | null
        }
        Update: {
          active_refs?: number | null
          current_rate_pct?: number | null
          current_tier_id?: string | null
          current_tier_name?: string | null
          net_mrr_cents?: number | null
          next_min_active_refs?: number | null
          next_min_net_mrr_cents?: number | null
          next_rate_pct?: number | null
          next_tier_id?: string | null
          next_tier_name?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bo_v0_api_keys: {
        Row: {
          api_key: string
          created_at: string
          id: string
          is_active: boolean
          is_blocked: boolean
          last_error: string | null
          last_used_at: string | null
          message_limit: number
          messages_used: number
          name: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_blocked?: boolean
          last_error?: string | null
          last_used_at?: string | null
          message_limit?: number
          messages_used?: number
          name: string
          window_started_at?: string
        }
        Update: {
          api_key?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_blocked?: boolean
          last_error?: string | null
          last_used_at?: string | null
          message_limit?: number
          messages_used?: number
          name?: string
          window_started_at?: string
        }
        Relationships: []
      }
      bo_video_models: {
        Row: {
          api_version: string
          billing_mode: string
          cost_per_second_usd: number | null
          cost_per_video_usd: number | null
          created_at: string
          credits_per_second: number | null
          credits_per_video: number | null
          default_aspect: string
          default_duration: number
          default_resolution: string
          description: string | null
          display_name: string
          endpoint_image_to_video: string | null
          endpoint_reference_to_video: string | null
          endpoint_start_end_frame: string | null
          endpoint_text_to_video: string | null
          free_trial_count: number
          id: string
          is_active: boolean
          is_featured: boolean
          is_new: boolean
          is_premium: boolean
          max_input_images: number
          model_id_api: string | null
          provider: string
          provider_pool: string | null
          slug: string
          sort_order: number
          supported_aspects: NonNullable<Json>
          supported_durations: NonNullable<Json>
          supported_resolutions: NonNullable<Json>
          supports_audio: boolean
          supports_camera_control: boolean
          supports_first_frame: boolean
          supports_last_frame: boolean
          supports_lipsync: boolean
          supports_multi_image: boolean
          supports_multi_shot: boolean
          supports_start_end_frame: boolean
          supports_video_editing: boolean
          supports_voice_clone: boolean
          thumbnail_url: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_version?: string
          billing_mode?: string
          cost_per_second_usd?: number | null
          cost_per_video_usd?: number | null
          created_at?: string
          credits_per_second?: number | null
          credits_per_video?: number | null
          default_aspect?: string
          default_duration?: number
          default_resolution?: string
          description?: string | null
          display_name: string
          endpoint_image_to_video?: string | null
          endpoint_reference_to_video?: string | null
          endpoint_start_end_frame?: string | null
          endpoint_text_to_video?: string | null
          free_trial_count?: number
          id?: string
          is_active?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_premium?: boolean
          max_input_images?: number
          model_id_api?: string | null
          provider: string
          provider_pool?: string | null
          slug: string
          sort_order?: number
          supported_aspects?: NonNullable<Json>
          supported_durations?: NonNullable<Json>
          supported_resolutions?: NonNullable<Json>
          supports_audio?: boolean
          supports_camera_control?: boolean
          supports_first_frame?: boolean
          supports_last_frame?: boolean
          supports_lipsync?: boolean
          supports_multi_image?: boolean
          supports_multi_shot?: boolean
          supports_start_end_frame?: boolean
          supports_video_editing?: boolean
          supports_voice_clone?: boolean
          thumbnail_url?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          api_version?: string
          billing_mode?: string
          cost_per_second_usd?: number | null
          cost_per_video_usd?: number | null
          created_at?: string
          credits_per_second?: number | null
          credits_per_video?: number | null
          default_aspect?: string
          default_duration?: number
          default_resolution?: string
          description?: string | null
          display_name?: string
          endpoint_image_to_video?: string | null
          endpoint_reference_to_video?: string | null
          endpoint_start_end_frame?: string | null
          endpoint_text_to_video?: string | null
          free_trial_count?: number
          id?: string
          is_active?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_premium?: boolean
          max_input_images?: number
          model_id_api?: string | null
          provider?: string
          provider_pool?: string | null
          slug?: string
          sort_order?: number
          supported_aspects?: NonNullable<Json>
          supported_durations?: NonNullable<Json>
          supported_resolutions?: NonNullable<Json>
          supports_audio?: boolean
          supports_camera_control?: boolean
          supports_first_frame?: boolean
          supports_last_frame?: boolean
          supports_lipsync?: boolean
          supports_multi_image?: boolean
          supports_multi_shot?: boolean
          supports_start_end_frame?: boolean
          supports_video_editing?: boolean
          supports_voice_clone?: boolean
          thumbnail_url?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      bo_video_quota_usage: {
        Row: {
          created_at: string
          id: string
          model: string | null
          period: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          model?: string | null
          period?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          model?: string | null
          period?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_voice_templates: {
        Row: {
          audio_file_url: string
          created_at: string
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          preview_image_url: string | null
        }
        ComputedFields: never
        Insert: {
          audio_file_url: string
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          preview_image_url?: string | null
        }
        Update: {
          audio_file_url?: string
          created_at?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          preview_image_url?: string | null
        }
        Relationships: []
      }
      bo_wavespeed_keys: {
        Row: {
          api_key: string
          balance_usd: number
          created_at: string
          failure_count: number
          id: string
          label: string | null
          last_error: string | null
          last_used_at: string | null
          spent_usd: number
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_key: string
          balance_usd?: number
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          spent_usd?: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          api_key?: string
          balance_usd?: number
          created_at?: string
          failure_count?: number
          id?: string
          label?: string | null
          last_error?: string | null
          last_used_at?: string | null
          spent_usd?: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bo_withdrawal_requests: {
        Row: {
          admin_note: string | null
          amount: number
          created_at: string
          id: string
          method: string
          payment_address: string | null
          payment_details: string
          payment_method_id: string | null
          processed_at: string | null
          status: string
          telegram_message_id: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          created_at?: string
          id?: string
          method?: string
          payment_address?: string | null
          payment_details?: string
          payment_method_id?: string | null
          processed_at?: string | null
          status?: string
          telegram_message_id?: number | null
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          created_at?: string
          id?: string
          method?: string
          payment_address?: string | null
          payment_details?: string
          payment_method_id?: string | null
          processed_at?: string | null
          status?: string
          telegram_message_id?: number | null
          user_id?: string
        }
        Relationships: []
      }
      bo_workspace_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: Json | null
          target_id: string | null
          target_type: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
          workspace_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_brand_kit: {
        Row: {
          accent_color: string | null
          body_font: string | null
          brand_description: string | null
          cover_url: string | null
          heading_font: string | null
          logo_url: string | null
          primary_color: string | null
          secondary_color: string | null
          tone_of_voice: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          body_font?: string | null
          brand_description?: string | null
          cover_url?: string | null
          heading_font?: string | null
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          tone_of_voice?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accent_color?: string | null
          body_font?: string | null
          brand_description?: string | null
          cover_url?: string | null
          heading_font?: string | null
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          tone_of_voice?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_invites: {
        Row: {
          accepted_by: string | null
          created_at: string
          expires_at: string
          id: string
          invite_email: string
          invite_token: string
          invited_by: string
          role: Database["public"]["Enums"]["bo_workspace_role"]
          status: Database["public"]["Enums"]["bo_workspace_invite_status"]
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invite_email: string
          invite_token?: string
          invited_by: string
          role?: Database["public"]["Enums"]["bo_workspace_role"]
          status?: Database["public"]["Enums"]["bo_workspace_invite_status"]
          workspace_id: string
        }
        Update: {
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invite_email?: string
          invite_token?: string
          invited_by?: string
          role?: Database["public"]["Enums"]["bo_workspace_role"]
          status?: Database["public"]["Enums"]["bo_workspace_invite_status"]
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_join_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_member_status: {
        Row: {
          id: string
          suspended: boolean
          suspended_at: string | null
          suspended_by: string | null
          suspended_reason: string | null
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          suspended?: boolean
          suspended_at?: string | null
          suspended_by?: string | null
          suspended_reason?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          id?: string
          suspended?: boolean
          suspended_at?: string | null
          suspended_by?: string | null
          suspended_reason?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_members: {
        Row: {
          id: string
          joined_at: string
          monthly_limit: number | null
          monthly_period_start: string
          monthly_used: number
          role: Database["public"]["Enums"]["bo_workspace_role"]
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          monthly_limit?: number | null
          monthly_period_start?: string
          monthly_used?: number
          role?: Database["public"]["Enums"]["bo_workspace_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          monthly_limit?: number | null
          monthly_period_start?: string
          monthly_used?: number
          role?: Database["public"]["Enums"]["bo_workspace_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_notification_prefs: {
        Row: {
          email: NonNullable<Json>
          id: string
          in_app: NonNullable<Json>
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          email?: NonNullable<Json>
          id?: string
          in_app?: NonNullable<Json>
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          email?: NonNullable<Json>
          id?: string
          in_app?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_settings: {
        Row: {
          blocked_keywords: string[] | null
          content_policy: string
          default_language: string | null
          default_timezone: string | null
          require_join_approval: boolean
          sso_enabled: boolean
          sso_entity_id: string | null
          sso_metadata_url: string | null
          sso_provider: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_keywords?: string[] | null
          content_policy?: string
          default_language?: string | null
          default_timezone?: string | null
          require_join_approval?: boolean
          sso_enabled?: boolean
          sso_entity_id?: string | null
          sso_metadata_url?: string | null
          sso_provider?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          blocked_keywords?: string[] | null
          content_policy?: string
          default_language?: string | null
          default_timezone?: string | null
          require_join_approval?: boolean
          sso_enabled?: boolean
          sso_entity_id?: string | null
          sso_metadata_url?: string | null
          sso_provider?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_shared_resources: {
        Row: {
          created_at: string
          id: string
          resource_id: string
          resource_type: string
          shared_by: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          resource_id: string
          resource_type: string
          shared_by: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          resource_id?: string
          resource_type?: string
          shared_by?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_task_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          mime_type: string | null
          task_id: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          mime_type?: string | null
          task_id: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          mime_type?: string | null
          task_id?: string
          uploaded_by?: string
        }
        Relationships: []
      }
      bo_workspace_task_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          task_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: []
      }
      bo_workspace_tasks: {
        Row: {
          assignee_id: string | null
          completed_at: string | null
          conversation_id: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          parent_task_id: string | null
          position: number
          priority: Database["public"]["Enums"]["bo_workspace_task_priority"]
          project_id: string | null
          status: Database["public"]["Enums"]["bo_workspace_task_status"]
          tags: string[]
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          completed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          parent_task_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["bo_workspace_task_priority"]
          project_id?: string | null
          status?: Database["public"]["Enums"]["bo_workspace_task_status"]
          tags?: string[]
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          assignee_id?: string | null
          completed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          parent_task_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["bo_workspace_task_priority"]
          project_id?: string | null
          status?: Database["public"]["Enums"]["bo_workspace_task_status"]
          tags?: string[]
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspace_usage: {
        Row: {
          action_type: string
          amount: number
          created_at: string
          description: string | null
          id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          action_type?: string
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      bo_workspaces: {
        Row: {
          archived_at: string | null
          avatar_url: string | null
          created_at: string
          credits: number
          default_member_monthly_limit: number | null
          id: string
          name: string
          owner_id: string
          plan: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          avatar_url?: string | null
          created_at?: string
          credits?: number
          default_member_monthly_limit?: number | null
          id?: string
          name: string
          owner_id: string
          plan?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          avatar_url?: string | null
          created_at?: string
          credits?: number
          default_member_monthly_limit?: number | null
          id?: string
          name?: string
          owner_id?: string
          plan?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bo_youtube_conversations: {
        Row: {
          channel_name: string | null
          created_at: string
          duration: string | null
          id: string
          thumbnail_url: string | null
          transcript: string | null
          updated_at: string
          user_id: string
          video_id: string
          video_title: string | null
          video_url: string
        }
        ComputedFields: never
        Insert: {
          channel_name?: string | null
          created_at?: string
          duration?: string | null
          id?: string
          thumbnail_url?: string | null
          transcript?: string | null
          updated_at?: string
          user_id: string
          video_id: string
          video_title?: string | null
          video_url: string
        }
        Update: {
          channel_name?: string | null
          created_at?: string
          duration?: string | null
          id?: string
          thumbnail_url?: string | null
          transcript?: string | null
          updated_at?: string
          user_id?: string
          video_id?: string
          video_title?: string | null
          video_url?: string
        }
        Relationships: []
      }
      bo_youtube_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      bo_yt_video_chat_messages: {
        Row: {
          chat_id: string
          content: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          content: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          chat_id?: string
          content?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      bo_yt_video_chats: {
        Row: {
          channel_name: string | null
          created_at: string
          id: string
          session_id: string
          thumbnail_url: string | null
          transcript: string | null
          updated_at: string
          user_id: string | null
          video_id: string
          video_title: string | null
          video_url: string
        }
        ComputedFields: never
        Insert: {
          channel_name?: string | null
          created_at?: string
          id?: string
          session_id: string
          thumbnail_url?: string | null
          transcript?: string | null
          updated_at?: string
          user_id?: string | null
          video_id?: string
          video_title?: string | null
          video_url: string
        }
        Update: {
          channel_name?: string | null
          created_at?: string
          id?: string
          session_id?: string
          thumbnail_url?: string | null
          transcript?: string | null
          updated_at?: string
          user_id?: string | null
          video_id?: string
          video_title?: string | null
          video_url?: string
        }
        Relationships: []
      }
      bot_group_members: {
        Row: {
          bot_id: string
          created_at: string
          group_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          created_at?: string
          group_id: string
          position?: number
        }
        Update: {
          bot_id?: string
          created_at?: string
          group_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "bot_group_members_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bot_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "bot_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_group_memories: {
        Row: {
          content: string
          created_at: string
          group_id: string
          id: string
          source_bot_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          group_id: string
          id: string
          source_bot_id?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          group_id?: string
          id?: string
          source_bot_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_group_memories_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "bot_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_groups: {
        Row: {
          avatar_url: string | null
          category: string
          coordinator_id: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          category?: string
          coordinator_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          category?: string
          coordinator_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_groups_coordinator_id_fkey"
            columns: ["coordinator_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_phone_agents: {
        Row: {
          bot_id: string
          config_hash: string | null
          telnyx_assistant_id: string
          texml_app_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          config_hash?: string | null
          telnyx_assistant_id: string
          texml_app_id?: string | null
          updated_at?: string
        }
        Update: {
          bot_id?: string
          config_hash?: string | null
          telnyx_assistant_id?: string
          texml_app_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_phone_agents_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: true
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_skills: {
        Row: {
          bot_id: string
          created_at: string
          description: string
          enabled: boolean
          id: string
          instructions: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          created_at?: string
          description?: string
          enabled?: boolean
          id?: string
          instructions?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string
          created_at?: string
          description?: string
          enabled?: boolean
          id?: string
          instructions?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_skills_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      bots: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          instructions: string | null
          is_public: boolean
          look: NonNullable<Json>
          model: string | null
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          instructions?: string | null
          is_public?: boolean
          look?: NonNullable<Json>
          model?: string | null
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          instructions?: string | null
          is_public?: boolean
          look?: NonNullable<Json>
          model?: string | null
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      card_billing: {
        Row: {
          card_agreement_id: string | null
          card_masked: string | null
          card_token: string | null
          check_order_id: string | null
          created_at: string
          failures: number
          interval: string
          last_error: string | null
          next_charge_at: string | null
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_agreement_id?: string | null
          card_masked?: string | null
          card_token?: string | null
          check_order_id?: string | null
          created_at?: string
          failures?: number
          interval: string
          last_error?: string | null
          next_charge_at?: string | null
          status?: string
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          card_agreement_id?: string | null
          card_masked?: string | null
          card_token?: string | null
          check_order_id?: string | null
          created_at?: string
          failures?: number
          interval?: string
          last_error?: string | null
          next_charge_at?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      channel_deliveries: {
        Row: {
          created_at: string
          event_id: string
          id: string
          identity_id: string | null
          platform: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          identity_id?: string | null
          platform: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          identity_id?: string | null
          platform?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_deliveries_identity_id_fkey"
            columns: ["identity_id"]
            isOneToOne: false
            referencedRelation: "channel_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_identities: {
        Row: {
          bot_id: string
          conversation_id: string | null
          created_at: string
          external_user_id: string
          id: string
          platform: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          conversation_id?: string | null
          created_at?: string
          external_user_id: string
          id?: string
          platform: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string
          conversation_id?: string | null
          created_at?: string
          external_user_id?: string
          id?: string
          platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_identities_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_identities_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_pairings: {
        Row: {
          bot_id: string
          created_at: string
          expires_at: string
          id: string
          platform: string
          token_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          created_at?: string
          expires_at: string
          id?: string
          platform: string
          token_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          platform?: string
          token_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_pairings_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reports: {
        Row: {
          bot_id: string | null
          content_excerpt: string | null
          content_type: string | null
          created_at: string | null
          details: string | null
          id: string
          message_id: string | null
          reason: string
          session_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          content_excerpt?: string | null
          content_type?: string | null
          created_at?: string | null
          details?: string | null
          id?: string
          message_id?: string | null
          reason: string
          session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          bot_id?: string | null
          content_excerpt?: string | null
          content_type?: string | null
          created_at?: string | null
          details?: string | null
          id?: string
          message_id?: string | null
          reason?: string
          session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          bot_id: string | null
          context_summary: string | null
          context_summary_at: string | null
          created_at: string
          group_id: string | null
          id: string
          is_hidden: boolean
          stop_requested_at: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          context_summary?: string | null
          context_summary_at?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          is_hidden?: boolean
          stop_requested_at?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          context_summary?: string | null
          context_summary_at?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          is_hidden?: boolean
          stop_requested_at?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "bot_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      desktop_commands: {
        Row: {
          args: NonNullable<Json>
          command: string
          completed_at: string | null
          created_at: string | null
          device_id: string
          error: string | null
          id: string
          result: Json | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          args?: NonNullable<Json>
          command: string
          completed_at?: string | null
          created_at?: string | null
          device_id: string
          error?: string | null
          id?: string
          result?: Json | null
          status?: string
          user_id: string
        }
        Update: {
          args?: NonNullable<Json>
          command?: string
          completed_at?: string | null
          created_at?: string | null
          device_id?: string
          error?: string | null
          id?: string
          result?: Json | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desktop_commands_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "desktop_devices"
            referencedColumns: ["id"]
          },
        ]
      }
      desktop_devices: {
        Row: {
          agent_version: string | null
          created_at: string | null
          id: string
          last_seen_at: string | null
          name: string
          os: string | null
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_version?: string | null
          created_at?: string | null
          id?: string
          last_seen_at?: string | null
          name: string
          os?: string | null
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          agent_version?: string | null
          created_at?: string | null
          id?: string
          last_seen_at?: string | null
          name?: string
          os?: string | null
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      desktop_pairing_codes: {
        Row: {
          code_hash: string
          expires_at: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          expires_at: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          expires_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      free_video_call_daily_usage: {
        Row: {
          call_day: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          call_day?: string
          created_at?: string
          user_id: string
        }
        Update: {
          call_day?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gift_cards: {
        Row: {
          code: string
          created_at: string
          id: string
          interval: string
          order_id: string
          purchaser_id: string
          redeemed_at: string | null
          redeemed_by: string | null
          status: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          interval: string
          order_id: string
          purchaser_id: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          status?: string
          tier: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          interval?: string
          order_id?: string
          purchaser_id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          status?: string
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_cards_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          bot_id: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      morning_record_deliveries: {
        Row: {
          attempts: number
          bot_id: string
          created_at: string
          duration_seconds: number | null
          error: string | null
          id: string
          idempotency_key: string
          local_date: string
          message_id: string | null
          notes: NonNullable<Json>
          status: string
          test: boolean
          tts_chars: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          bot_id: string
          created_at?: string
          duration_seconds?: number | null
          error?: string | null
          id?: string
          idempotency_key: string
          local_date: string
          message_id?: string | null
          notes?: NonNullable<Json>
          status: string
          test?: boolean
          tts_chars?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          bot_id?: string
          created_at?: string
          duration_seconds?: number | null
          error?: string | null
          id?: string
          idempotency_key?: string
          local_date?: string
          message_id?: string | null
          notes?: NonNullable<Json>
          status?: string
          test?: boolean
          tts_chars?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      native_push_tokens: {
        Row: {
          created_at: string
          id: string
          package: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          package?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          package?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      native_voice_devices: {
        Row: {
          created_at: string
          id: string
          last_used_at: string | null
          secret_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          secret_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          secret_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_orders: {
        Row: {
          amount: number
          checkout_ref: string | null
          created_at: string
          currency: string
          discount_percent: number
          id: string
          interval: string
          method: string | null
          provider: string
          provider_ref: string | null
          purpose: string
          status: string
          tier: string
          updated_at: string
          usd_amount: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          checkout_ref?: string | null
          created_at?: string
          currency: string
          discount_percent?: number
          id: string
          interval: string
          method?: string | null
          provider: string
          provider_ref?: string | null
          purpose?: string
          status?: string
          tier: string
          updated_at?: string
          usd_amount?: number | null
          user_id: string
        }
        Update: {
          amount?: number
          checkout_ref?: string | null
          created_at?: string
          currency?: string
          discount_percent?: number
          id?: string
          interval?: string
          method?: string | null
          provider?: string
          provider_ref?: string | null
          purpose?: string
          status?: string
          tier?: string
          updated_at?: string
          usd_amount?: number | null
          user_id?: string
        }
        Relationships: []
      }
      people_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      people_group_invites: {
        Row: {
          created_at: string
          created_by: string
          thread_id: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          thread_id: string
          token?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          thread_id?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_group_invites_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: true
            referencedRelation: "people_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      people_group_join_requests: {
        Row: {
          created_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          thread_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          thread_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          thread_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_group_join_requests_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "people_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      people_messages: {
        Row: {
          bot_id: string | null
          content: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          sender_id: string | null
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          content: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          sender_id?: string | null
          thread_id: string
        }
        Update: {
          bot_id?: string | null
          content?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          sender_id?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_messages_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "people_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      people_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          thread_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "people_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      people_thread_bots: {
        Row: {
          added_by: string
          bot_id: string
          created_at: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          added_by: string
          bot_id: string
          created_at?: string
          thread_id: string
        }
        Update: {
          added_by?: string
          bot_id?: string
          created_at?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_thread_bots_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_thread_bots_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "people_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      people_thread_members: {
        Row: {
          joined_at: string
          last_read_at: string
          role: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          last_read_at?: string
          role?: string
          thread_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
          last_read_at?: string
          role?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_thread_members_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "people_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      people_threads: {
        Row: {
          add_members_locked: boolean
          avatar_url: string | null
          created_at: string
          created_by: string
          description: string
          direct_key: string | null
          id: string
          join_requires_approval: boolean
          kind: string
          name: string | null
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          add_members_locked?: boolean
          avatar_url?: string | null
          created_at?: string
          created_by: string
          description?: string
          direct_key?: string | null
          id?: string
          join_requires_approval?: boolean
          kind?: string
          name?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          add_members_locked?: boolean
          avatar_url?: string | null
          created_at?: string
          created_by?: string
          description?: string
          direct_key?: string | null
          id?: string
          join_requires_approval?: boolean
          kind?: string
          name?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      phone_calls: {
        Row: {
          agent_number: string | null
          agentphone_call_id: string | null
          bot_id: string | null
          call_control_id: string | null
          conversation_id: string | null
          counterpart: string
          created_at: string
          direction: string
          duration_sec: number | null
          ended_at: string | null
          error: string | null
          id: string
          purpose: string | null
          status: string
          summary: string | null
          telnyx_conversation_id: string | null
          transcript: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_number?: string | null
          agentphone_call_id?: string | null
          bot_id?: string | null
          call_control_id?: string | null
          conversation_id?: string | null
          counterpart: string
          created_at?: string
          direction: string
          duration_sec?: number | null
          ended_at?: string | null
          error?: string | null
          id?: string
          purpose?: string | null
          status?: string
          summary?: string | null
          telnyx_conversation_id?: string | null
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_number?: string | null
          agentphone_call_id?: string | null
          bot_id?: string | null
          call_control_id?: string | null
          conversation_id?: string | null
          counterpart?: string
          created_at?: string
          direction?: string
          duration_sec?: number | null
          ended_at?: string | null
          error?: string | null
          id?: string
          purpose?: string | null
          status?: string
          summary?: string | null
          telnyx_conversation_id?: string | null
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_calls_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phone_calls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_numbers: {
        Row: {
          assigned_at: string | null
          bot_id: string | null
          created_at: string
          e164: string
          id: string
          owner_id: string | null
          telnyx_number_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          bot_id?: string | null
          created_at?: string
          e164: string
          id?: string
          owner_id?: string | null
          telnyx_number_id: string
        }
        Update: {
          assigned_at?: string | null
          bot_id?: string | null
          created_at?: string
          e164?: string
          id?: string
          owner_id?: string | null
          telnyx_number_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_numbers_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: true
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_app_api_keys: {
        Row: {
          app_id: string
          created_at: string
          created_by: string | null
          id: string
          key_hash: string
          last_four: string
          last_used_at: string | null
          monthly_request_limit: number | null
          name: string
          prefix: string
          rate_limit_rpm: number
          revoked_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash: string
          last_four: string
          last_used_at?: string | null
          monthly_request_limit?: number | null
          name?: string
          prefix: string
          rate_limit_rpm?: number
          revoked_at?: string | null
          status?: string
        }
        Update: {
          app_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash?: string
          last_four?: string
          last_used_at?: string | null
          monthly_request_limit?: number | null
          name?: string
          prefix?: string
          rate_limit_rpm?: number
          revoked_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_app_api_keys_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "platform_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_apps: {
        Row: {
          client_id: string
          client_secret_hash: string | null
          client_secret_prefix: string | null
          client_type: string
          created_at: string
          description: string | null
          homepage_url: string | null
          id: string
          logo_url: string | null
          name: string
          owner_user_id: string
          redirect_uris: string[]
          scopes: string[]
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_secret_hash?: string | null
          client_secret_prefix?: string | null
          client_type?: string
          created_at?: string
          description?: string | null
          homepage_url?: string | null
          id?: string
          logo_url?: string | null
          name: string
          owner_user_id: string
          redirect_uris?: string[]
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_secret_hash?: string | null
          client_secret_prefix?: string | null
          client_type?: string
          created_at?: string
          description?: string | null
          homepage_url?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          owner_user_id?: string
          redirect_uris?: string[]
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_audit_events: {
        Row: {
          actor_user_id: string | null
          app_id: string | null
          created_at: string
          event: string
          id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          app_id?: string | null
          created_at?: string
          event: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Update: {
          actor_user_id?: string | null
          app_id?: string | null
          created_at?: string
          event?: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "platform_audit_events_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "platform_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_oauth_codes: {
        Row: {
          app_id: string
          code_challenge: string
          code_challenge_method: string
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          redirect_uri: string
          scopes: string[]
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          code_challenge: string
          code_challenge_method?: string
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          redirect_uri: string
          scopes: string[]
          used_at?: string | null
          user_id: string
        }
        Update: {
          app_id?: string
          code_challenge?: string
          code_challenge_method?: string
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          redirect_uri?: string
          scopes?: string[]
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_oauth_codes_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "platform_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_oauth_tokens: {
        Row: {
          access_expires_at: string
          access_token_hash: string
          app_id: string
          created_at: string
          id: string
          refresh_expires_at: string | null
          refresh_token_hash: string | null
          revoked_at: string | null
          revoked_reason: string | null
          scopes: string[]
          token_family_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_expires_at: string
          access_token_hash: string
          app_id: string
          created_at?: string
          id?: string
          refresh_expires_at?: string | null
          refresh_token_hash?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          scopes: string[]
          token_family_id?: string
          user_id: string
        }
        Update: {
          access_expires_at?: string
          access_token_hash?: string
          app_id?: string
          created_at?: string
          id?: string
          refresh_expires_at?: string | null
          refresh_token_hash?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          scopes?: string[]
          token_family_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_oauth_tokens_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "platform_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_rate_windows: {
        Row: {
          api_key_id: string
          hit_count: number
          window_start: string
          window_type: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          hit_count?: number
          window_start: string
          window_type: string
        }
        Update: {
          api_key_id?: string
          hit_count?: number
          window_start?: string
          window_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_rate_windows_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "platform_app_api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_usage_logs: {
        Row: {
          api_key_id: string | null
          app_id: string | null
          created_at: string
          endpoint: string
          http_status: number | null
          id: string
          input_tokens: number | null
          model: string | null
          operation_key: string | null
          output_tokens: number | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_key_id?: string | null
          app_id?: string | null
          created_at?: string
          endpoint: string
          http_status?: number | null
          id?: string
          input_tokens?: number | null
          model?: string | null
          operation_key?: string | null
          output_tokens?: number | null
          status?: string
          user_id?: string | null
        }
        Update: {
          api_key_id?: string | null
          app_id?: string | null
          created_at?: string
          endpoint?: string
          http_status?: number | null
          id?: string
          input_tokens?: number | null
          model?: string | null
          operation_key?: string | null
          output_tokens?: number | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_usage_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "platform_app_api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_usage_logs_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "platform_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          age: number | null
          avatar_url: string | null
          created_at: string
          display_name: string | null
          group_invites: string
          id: string
          language: string
          onboarding_completed: boolean
          phone_e164: string | null
          primary_bot_id: string | null
          referred_by: string | null
          updated_at: string
          user_type: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          group_invites?: string
          id: string
          language?: string
          onboarding_completed?: boolean
          phone_e164?: string | null
          primary_bot_id?: string | null
          referred_by?: string | null
          updated_at?: string
          user_type?: string | null
          username?: string | null
        }
        Update: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          group_invites?: string
          id?: string
          language?: string
          onboarding_completed?: boolean
          phone_e164?: string | null
          primary_bot_id?: string | null
          referred_by?: string | null
          updated_at?: string
          user_type?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_primary_bot_id_fkey"
            columns: ["primary_bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_codes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          duration_days: number
          expires_at: string | null
          max_uses: number | null
          per_user_once: boolean
          starts_at: string | null
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          duration_days: number
          expires_at?: string | null
          max_uses?: number | null
          per_user_once?: boolean
          starts_at?: string | null
          tier: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          duration_days?: number
          expires_at?: string | null
          max_uses?: number | null
          per_user_once?: boolean
          starts_at?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      promo_redemptions: {
        Row: {
          code: string
          id: string
          redeemed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          code?: string
          id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_redemptions_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["code"]
          },
        ]
      }
      provider_api_keys: {
        Row: {
          api_key: string
          cooldown_until: string | null
          created_at: string
          failure_count: number
          id: string
          last_error: string | null
          last_used_at: string | null
          provider: string
          status: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          last_error?: string | null
          last_used_at?: string | null
          provider: string
          status?: string
        }
        Update: {
          api_key?: string
          cooldown_until?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          last_error?: string | null
          last_used_at?: string | null
          provider?: string
          status?: string
        }
        Relationships: []
      }
      referral_events: {
        Row: {
          amount: number | null
          code: string
          created_at: string
          currency: string | null
          event: string
          id: string
          order_id: string | null
          usd_amount: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          code: string
          created_at?: string
          currency?: string | null
          event: string
          id?: string
          order_id?: string | null
          usd_amount?: number | null
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          code?: string
          created_at?: string
          currency?: string | null
          event?: string
          id?: string
          order_id?: string | null
          usd_amount?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      referral_marketers: {
        Row: {
          code: string
          created_at: string
          owner_id: string | null
          share_percent: number
          telegram_username: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          owner_id?: string | null
          share_percent?: number
          telegram_username?: string
        }
        Update: {
          code?: string
          created_at?: string
          owner_id?: string | null
          share_percent?: number
          telegram_username?: string
        }
        Relationships: []
      }
      slo_events: {
        Row: {
          created_at: string
          duration_ms: number
          event: string
          id: string
          meta: NonNullable<Json>
          ok: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms: number
          event: string
          id?: string
          meta?: NonNullable<Json>
          ok?: boolean
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number
          event?: string
          id?: string
          meta?: NonNullable<Json>
          ok?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          auto_renew: boolean
          created_at: string
          current_period_end: string
          interval: string
          last_order_id: string | null
          plan: string
          provider: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          created_at?: string
          current_period_end: string
          interval: string
          last_order_id?: string | null
          plan: string
          provider: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_renew?: boolean
          created_at?: string
          current_period_end?: string
          interval?: string
          last_order_id?: string | null
          plan?: string
          provider?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_last_order_id_fkey"
            columns: ["last_order_id"]
            isOneToOne: false
            referencedRelation: "payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      team_task_items: {
        Row: {
          bot_id: string | null
          created_at: string
          error: string | null
          id: string
          idempotency_key: string
          result: string | null
          slice: string
          status: string
          steps_used: number
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          created_at?: string
          error?: string | null
          id: string
          idempotency_key: string
          result?: string | null
          slice?: string
          status?: string
          steps_used?: number
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          idempotency_key?: string
          result?: string | null
          slice?: string
          status?: string
          steps_used?: number
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_task_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "team_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      team_tasks: {
        Row: {
          budget_steps: number
          conversation_id: string | null
          coordinator_bot_id: string | null
          created_at: string
          finished_at: string | null
          goal: string
          group_id: string | null
          id: string
          plan: NonNullable<Json>
          report: string | null
          spent_steps: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget_steps?: number
          conversation_id?: string | null
          coordinator_bot_id?: string | null
          created_at?: string
          finished_at?: string | null
          goal?: string
          group_id?: string | null
          id: string
          plan?: NonNullable<Json>
          report?: string | null
          spent_steps?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          budget_steps?: number
          conversation_id?: string | null
          coordinator_bot_id?: string | null
          created_at?: string
          finished_at?: string | null
          goal?: string
          group_id?: string | null
          id?: string
          plan?: NonNullable<Json>
          report?: string | null
          spent_steps?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_tasks_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_tasks_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "bot_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_inbox: {
        Row: {
          chat_id: number | null
          chat_title: string | null
          created_at: string
          doc_id: string
          from_name: string | null
          id: string
          kind: string
          outgoing: boolean
          text: string | null
          update_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id?: number | null
          chat_title?: string | null
          created_at?: string
          doc_id: string
          from_name?: string | null
          id?: string
          kind: string
          outgoing?: boolean
          text?: string | null
          update_id: number
          user_id: string
        }
        Update: {
          chat_id?: number | null
          chat_title?: string | null
          created_at?: string
          doc_id?: string
          from_name?: string | null
          id?: string
          kind?: string
          outgoing?: boolean
          text?: string | null
          update_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_inbox_doc_id_fkey"
            columns: ["doc_id"]
            isOneToOne: false
            referencedRelation: "agent_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_operators: {
        Row: {
          chat_id: number | null
          created_at: string
          marketer_code: string | null
          role: string
          username: string
        }
        ComputedFields: never
        Insert: {
          chat_id?: number | null
          created_at?: string
          marketer_code?: string | null
          role: string
          username: string
        }
        Update: {
          chat_id?: number | null
          created_at?: string
          marketer_code?: string | null
          role?: string
          username?: string
        }
        Relationships: []
      }
      telephony_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      trial_notifications: {
        Row: {
          channel: string
          kind: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          kind: string
          sent_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          kind?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trial_notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trial_token_usage: {
        Row: {
          tokens: number
          updated_at: string
          usage_day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          tokens?: number
          updated_at?: string
          usage_day?: string
          user_id: string
        }
        Update: {
          tokens?: number
          updated_at?: string
          usage_day?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string
          language: string
          notifications: NonNullable<Json>
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          language?: string
          notifications?: NonNullable<Json>
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          language?: string
          notifications?: NonNullable<Json>
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_items: {
        Row: {
          ai_usage: string | null
          created_at: string
          detail: string
          expiry: string | null
          holder: string | null
          id: string
          kind: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_usage?: string | null
          created_at?: string
          detail?: string
          expiry?: string | null
          holder?: string | null
          id: string
          kind: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_usage?: string | null
          created_at?: string
          detail?: string
          expiry?: string | null
          holder?: string | null
          id?: string
          kind?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      voice_call_sessions: {
        Row: {
          bot_id: string | null
          conversation_id: string | null
          created_at: string
          duration_seconds: number
          ended_at: string | null
          est_cost_usd: number
          group_id: string | null
          id: string
          language: string
          metadata: NonNullable<Json>
          started_at: string | null
          stt_seconds: number
          tts_chars: number
          turns: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          conversation_id?: string | null
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          est_cost_usd?: number
          group_id?: string | null
          id: string
          language?: string
          metadata?: NonNullable<Json>
          started_at?: string | null
          stt_seconds?: number
          tts_chars?: number
          turns?: number
          user_id: string
        }
        Update: {
          bot_id?: string | null
          conversation_id?: string | null
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          est_cost_usd?: number
          group_id?: string | null
          id?: string
          language?: string
          metadata?: NonNullable<Json>
          started_at?: string | null
          stt_seconds?: number
          tts_chars?: number
          turns?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_call_sessions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_operations: {
        Row: {
          created_at: string
          id: string
          operation_key: string
          request_hash: string
          result: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          operation_key: string
          request_hash: string
          result?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          operation_key?: string
          request_hash?: string
          result?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_links: {
        Row: {
          bot_id: string | null
          code_hash: string | null
          conversation_id: string | null
          created_at: string
          expires_at: string | null
          id: string
          linked_at: string | null
          phone: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bot_id?: string | null
          code_hash?: string | null
          conversation_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          linked_at?: string | null
          phone: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          bot_id?: string | null
          code_hash?: string | null
          conversation_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          linked_at?: string | null
          phone?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_links_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_links_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _plan_for_user: { Args: { p_user_id: string }; Returns: string }
      _tokens_today_for_user: { Args: { p_user_id: string }; Returns: number }
      _trial_eligible: { Args: { p_user: string }; Returns: boolean }
      _trial_recently_ended: { Args: { p_user: string }; Returns: boolean }
      _trial_used: { Args: { p_user: string }; Returns: boolean }
      add_people_bot: {
        Args: { p_bot: string; p_thread: string }
        Returns: undefined
      }
      add_people_member: {
        Args: { p_thread: string; p_username: string }
        Returns: undefined
      }
      agent_usage_status: { Args: Record<PropertyKey, never>; Returns: Json }
      begin_card_trial: {
        Args: {
          p_amount: number
          p_interval: string
          p_order: string
          p_tier: string
          p_user: string
        }
        Returns: boolean
      }
      bo_accept_conversation_invite: {
        Args: { p_token: string }
        Returns: Json
      }
      bo_bump_conversation: {
        Args: { p_conversation_id: string }
        Returns: undefined
      }
      bo_check_api_rate_limit: {
        Args: {
          _endpoint: string
          _request_limit: number
          _window_seconds: number
        }
        Returns: {
          allowed: boolean
          retry_after: number
        }[]
      }
      bo_claim_daily_credits: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      bo_claim_referral_milestone: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      bo_claim_referral_signup: { Args: { p_code: string }; Returns: Json }
      bo_complete_referral_task: { Args: { p_task_key: string }; Returns: Json }
      bo_consume_daily_free_or_credits: {
        Args: {
          p_cost?: number
          p_description?: string
          p_feature: string
          p_free_per_day: number
        }
        Returns: Json
      }
      bo_consume_video_quota: {
        Args: { _model?: string; _unlimited?: boolean; _user_id?: string }
        Returns: Json
      }
      bo_create_notification: {
        Args: {
          p_message: string
          p_metadata?: Json
          p_title: string
          p_type: string
          p_user_id: string
        }
        Returns: string
      }
      bo_create_workspace: {
        Args: { p_name: string; p_plan?: string }
        Returns: {
          archived_at: string | null
          avatar_url: string | null
          created_at: string
          credits: number
          default_member_monthly_limit: number | null
          id: string
          name: string
          owner_id: string
          plan: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "bo_workspaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      bo_daily_credit_allowance: { Args: { _user_id: string }; Returns: number }
      bo_ensure_merged_balance: { Args: { _user_id: string }; Returns: number }
      bo_ensure_my_mailbox: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          created_at: string
          display_name: string | null
          external_enabled: boolean | null
          id: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "bo_mailboxes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      bo_get_credit_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      bo_get_invite_details: { Args: { p_token: string }; Returns: Json }
      bo_has_paid_plan: { Args: { p_user_id: string }; Returns: boolean }
      bo_has_role: {
        Args: {
          _role: Database["public"]["Enums"]["bo_app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      bo_is_conversation_member: {
        Args: { p_conversation_id: string }
        Returns: boolean
      }
      bo_is_workspace_member: {
        Args: { p_workspace_id: string }
        Returns: boolean
      }
      bo_my_referral_milestone: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      bo_next_provider_key: {
        Args: { p_provider: string }
        Returns: {
          api_key: string
          id: string
        }[]
      }
      bo_provider_key_counts: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      bo_report_provider_key_failure: {
        Args: { p_error: string; p_key_id: string }
        Returns: undefined
      }
      bo_report_provider_key_success: {
        Args: { p_key_id: string }
        Returns: undefined
      }
      bo_store_provider_key: {
        Args: { p_provider: string; p_value: string }
        Returns: Json
      }
      bo_update_profile_safe: {
        Args: {
          p_avatar_url?: string
          p_display_name?: string
          p_two_factor_enabled?: boolean
          p_user_id: string
        }
        Returns: undefined
      }
      can_add_to_group: {
        Args: { p_adder: string; p_target: string }
        Returns: boolean
      }
      can_send_people: { Args: { _thread: string }; Returns: boolean }
      cancel_my_card_billing: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cancel_my_trial: { Args: { p_user: string }; Returns: boolean }
      charge_agent_usage: {
        Args: { p_operation_key: string; p_user_id: string }
        Returns: Json
      }
      claim_agent_browser: {
        Args: { p_bot: string; p_token: string; p_user: string }
        Returns: {
          bot_id: string
          browser_use_profile_id: string | null
          context_id: string | null
          created_at: string
          hyperbrowser_profile_id: string | null
          hyperbrowser_profiles: NonNullable<Json>
          id: string
          lease_token: string | null
          lease_until: string | null
          project_id: string | null
          session_connect_url: string | null
          session_expires_at: string | null
          session_id: string | null
          session_key_id: string | null
          session_live_url: string | null
          session_provider: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "agent_browser_contexts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_agent_routines: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          conversation_id: string
          created_at: string
          goal: string
          id: string
          interval_hours: number
          interval_minutes: number | null
          last_error: string | null
          last_result: string | null
          lease_until: string | null
          next_run_at: string
          schedule_anchor_at: string | null
          title: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "agent_routines"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_agent_run: {
        Args: { p_id: string; p_lease_ms: number; p_user: string }
        Returns: {
          attempts: number
          bot_id: string | null
          conversation_id: string
          created_at: string
          cursor_at: string
          error: string | null
          id: string
          lease_until: string | null
          state: Json | null
          status: string
          time_zone: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "agent_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_due_card_charges: {
        Args: Record<PropertyKey, never>
        Returns: {
          card_agreement_id: string | null
          card_masked: string | null
          card_token: string | null
          check_order_id: string | null
          created_at: string
          failures: number
          interval: string
          last_error: string | null
          next_charge_at: string | null
          status: string
          tier: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "card_billing"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cleanup_account_data: { Args: { p_user: string }; Returns: undefined }
      complete_onboarding: {
        Args: {
          p_age: number
          p_avatar: string
          p_bot_name: string
          p_description: string
          p_instructions: string
          p_look: Json
          p_name: string
          p_type: string
        }
        Returns: string
      }
      consume_channel_pairing: {
        Args: {
          p_external_user: string
          p_platform: string
          p_token_hash: string
        }
        Returns: string
      }
      create_bots_guarded: { Args: { p_bots: Json }; Returns: Json }
      create_gift_card_order: {
        Args: {
          p_amount: number
          p_code: string
          p_currency: string
          p_interval: string
          p_method: string
          p_order: string
          p_provider: string
          p_tier: string
          p_usd: number
          p_user: string
        }
        Returns: {
          code: string
          created_at: string
          id: string
          interval: string
          order_id: string
          purchaser_id: string
          redeemed_at: string | null
          redeemed_by: string | null
          status: string
          tier: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "gift_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_kashier_promotional_order: {
        Args: {
          p_full_egp: number
          p_full_usd: number
          p_interval: string
          p_method: string
          p_order: string
          p_tier: string
          p_user: string
        }
        Returns: {
          amount: number
          checkout_ref: string | null
          created_at: string
          currency: string
          discount_percent: number
          id: string
          interval: string
          method: string | null
          provider: string
          provider_ref: string | null
          purpose: string
          status: string
          tier: string
          updated_at: string
          usd_amount: number | null
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "payment_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_people_group: {
        Args: { p_bot_ids: string[]; p_name: string; p_usernames: string[] }
        Returns: string
      }
      delete_own_message: { Args: { p_message: string }; Returns: undefined }
      delete_people_thread_for_all: {
        Args: { p_thread: string }
        Returns: undefined
      }
      edit_own_message: {
        Args: { p_content: string; p_message: string }
        Returns: undefined
      }
      edit_people_message: {
        Args: { p_content: string; p_delete?: boolean; p_message: string }
        Returns: {
          bot_id: string | null
          content: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          sender_id: string | null
          thread_id: string
        }
        SetofOptions: {
          from: "*"
          to: "people_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_agent_trial: { Args: { p_user_id: string }; Returns: string }
      ensure_my_agent_trial: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      finish_agent_job: {
        Args: {
          p_id: string
          p_metadata: Json
          p_text: string
          p_waiting: boolean
        }
        Returns: boolean
      }
      finish_card_charge: {
        Args: { p_error: string; p_ok: boolean; p_user: string }
        Returns: undefined
      }
      finish_routine_run: {
        Args: {
          p_metadata: Json
          p_next: string
          p_run: string
          p_text: string
          p_waiting: boolean
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_people_group_manager: { Args: { p_thread: string }; Returns: boolean }
      is_people_member: { Args: { _thread: string }; Returns: boolean }
      join_people_invite: { Args: { p_token: string }; Returns: string }
      join_people_public_group: { Args: { p_username: string }; Returns: Json }
      leave_people_thread: { Args: { p_thread: string }; Returns: undefined }
      mark_people_read: {
        Args: { p_thread: string; p_until: string }
        Returns: undefined
      }
      my_card_billing: { Args: Record<PropertyKey, never>; Returns: Json }
      my_device_sessions: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          is_current: boolean
          last_active_at: string
          user_agent: string
        }[]
      }
      my_people_threads: { Args: Record<PropertyKey, never>; Returns: Json }
      my_referral_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      my_trial_tokens_today: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      open_bot_thread: {
        Args: { p_bot: string }
        Returns: {
          bot_id: string | null
          context_summary: string | null
          context_summary_at: string | null
          created_at: string
          group_id: string | null
          id: string
          is_hidden: boolean
          stop_requested_at: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "conversations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      open_direct_thread: { Args: { p_username: string }; Returns: string }
      people_group_invite: {
        Args: { p_reset?: boolean; p_thread: string }
        Returns: string
      }
      people_media_allowed: {
        Args: { _name: string; _send: boolean }
        Returns: boolean
      }
      people_read_state: {
        Args: { p_thread: string }
        Returns: {
          last_read_at: string
          user_id: string
        }[]
      }
      people_thread_info: { Args: { p_thread: string }; Returns: Json }
      people_unread_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          thread_id: string
          unread_count: number
        }[]
      }
      plan_daily_token_limit: { Args: { p_plan: string }; Returns: number }
      platform_touch_key_limits: { Args: { p_key_id: string }; Returns: Json }
      platform_user_entitlement: { Args: { p_user_id: string }; Returns: Json }
      preview_people_invite: { Args: { p_token: string }; Returns: Json }
      preview_people_public_group: {
        Args: { p_username: string }
        Returns: Json
      }
      read_agentsky_api_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      read_channel_credential: { Args: { p_name: string }; Returns: string }
      read_kashier_credentials: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      read_runtime_credential: { Args: { p_name: string }; Returns: string }
      read_telegram_bot_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      record_trial_tokens: {
        Args: { p_tokens: number; p_user: string }
        Returns: undefined
      }
      redeem_gift_card: { Args: { p_code: string }; Returns: Json }
      remove_people_bot: {
        Args: { p_bot: string; p_thread: string }
        Returns: undefined
      }
      remove_people_member: {
        Args: { p_thread: string; p_user: string }
        Returns: undefined
      }
      reserve_agentphone_call: {
        Args: {
          p_bot: string
          p_call: string
          p_conversation: string
          p_goal: string
          p_to: string
          p_user: string
        }
        Returns: string
      }
      reserve_free_video_call_minute: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      review_people_join_request: {
        Args: { p_approve: boolean; p_thread: string; p_user: string }
        Returns: undefined
      }
      save_bot_group: {
        Args: {
          p_category?: string
          p_coordinator: string
          p_id?: string
          p_members: string[]
          p_name: string
        }
        Returns: {
          avatar_url: string | null
          category: string
          coordinator_id: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "bot_groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_wallet_once: {
        Args: { p_user: string; p_wallet: Json }
        Returns: Json
      }
      search_people: {
        Args: { p_query: string }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          username: string
        }[]
      }
      set_people_member_role: {
        Args: { p_role: string; p_thread: string; p_user: string }
        Returns: undefined
      }
      settle_payment_order: {
        Args: { p_order: string; p_ref: string }
        Returns: boolean
      }
      start_card_trial: {
        Args: {
          p_agreement: string
          p_masked: string
          p_order: string
          p_token: string
        }
        Returns: boolean
      }
      start_pro_trial: { Args: { p_user: string }; Returns: Json }
      store_agentsky_api_key: { Args: { p_key: string }; Returns: undefined }
      store_channel_credential: {
        Args: { p_name: string; p_value: string }
        Returns: undefined
      }
      store_runtime_credential: {
        Args: { p_name: string; p_value: string }
        Returns: undefined
      }
      store_telegram_bot_token: {
        Args: { p_token: string }
        Returns: undefined
      }
      subscription_discount: {
        Args: { p_interval: string; p_user: string }
        Returns: number
      }
      tg_notify: {
        Args: { p_chat_id: number; p_text: string }
        Returns: undefined
      }
      tg_notify_role: {
        Args: { p_code: string; p_role: string; p_text: string }
        Returns: undefined
      }
      trial_completion_discount: { Args: { p_user: string }; Returns: number }
      update_people_group: {
        Args: {
          p_avatar: string
          p_description: string
          p_name: string
          p_thread: string
        }
        Returns: undefined
      }
      update_people_group_controls: {
        Args: {
          p_add_members_locked: boolean
          p_avatar: string
          p_join_requires_approval: boolean
          p_name: string
          p_thread: string
          p_username: string
        }
        Returns: undefined
      }
      wallet_encryption_key: { Args: { p_candidate: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "user"
      bo_app_role: "admin" | "moderator" | "user"
      bo_bundle_order_status: "pending" | "approved" | "rejected"
      bo_memory_scope:
        | "account"
        | "conversation"
        | "project"
        | "file"
        | "preference"
      bo_workspace_invite_status: "pending" | "accepted" | "revoked" | "expired"
      bo_workspace_role:
        | "owner"
        | "admin"
        | "member"
        | "editor"
        | "viewer"
        | "billing_manager"
      bo_workspace_task_priority: "low" | "medium" | "high"
      bo_workspace_task_status: "todo" | "doing" | "done"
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

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      bo_app_role: ["admin", "moderator", "user"],
      bo_bundle_order_status: ["pending", "approved", "rejected"],
      bo_memory_scope: [
        "account",
        "conversation",
        "project",
        "file",
        "preference",
      ],
      bo_workspace_invite_status: ["pending", "accepted", "revoked", "expired"],
      bo_workspace_role: [
        "owner",
        "admin",
        "member",
        "editor",
        "viewer",
        "billing_manager",
      ],
      bo_workspace_task_priority: ["low", "medium", "high"],
      bo_workspace_task_status: ["todo", "doing", "done"],
    },
  },
} as const
