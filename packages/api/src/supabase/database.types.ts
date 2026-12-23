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
      appointment_access_tokens: {
        Row: {
          appointment_id: string
          created_at: string
          expires_at: string
          id: string
          purpose: Database["public"]["Enums"]["access_token_purpose"]
          revoked_at: string | null
          token_hash: string
          used_at: string | null
        }
        Insert: {
          appointment_id: string
          created_at?: string
          expires_at: string
          id?: string
          purpose: Database["public"]["Enums"]["access_token_purpose"]
          revoked_at?: string | null
          token_hash: string
          used_at?: string | null
        }
        Update: {
          appointment_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          purpose?: Database["public"]["Enums"]["access_token_purpose"]
          revoked_at?: string | null
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointment_access_tokens_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_events: {
        Row: {
          appointment_id: string
          created_at: string
          created_by: string | null
          event_type: Database["public"]["Enums"]["appointment_event_type"]
          from_status: Database["public"]["Enums"]["appointment_status"] | null
          id: string
          reason: string | null
          to_status: Database["public"]["Enums"]["appointment_status"]
        }
        Insert: {
          appointment_id: string
          created_at?: string
          created_by?: string | null
          event_type: Database["public"]["Enums"]["appointment_event_type"]
          from_status?: Database["public"]["Enums"]["appointment_status"] | null
          id?: string
          reason?: string | null
          to_status: Database["public"]["Enums"]["appointment_status"]
        }
        Update: {
          appointment_id?: string
          created_at?: string
          created_by?: string | null
          event_type?: Database["public"]["Enums"]["appointment_event_type"]
          from_status?: Database["public"]["Enums"]["appointment_status"] | null
          id?: string
          reason?: string | null
          to_status?: Database["public"]["Enums"]["appointment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "appointment_events_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_notification_events: {
        Row: {
          appointment_id: string
          channel: string
          created_at: string
          error_code: string | null
          id: string
          status: Database["public"]["Enums"]["notification_delivery_status"]
          type: Database["public"]["Enums"]["notification_type"]
          workspace_id: string
        }
        Insert: {
          appointment_id: string
          channel?: string
          created_at?: string
          error_code?: string | null
          id?: string
          status: Database["public"]["Enums"]["notification_delivery_status"]
          type: Database["public"]["Enums"]["notification_type"]
          workspace_id: string
        }
        Update: {
          appointment_id?: string
          channel?: string
          created_at?: string
          error_code?: string | null
          id?: string
          status?: Database["public"]["Enums"]["notification_delivery_status"]
          type?: Database["public"]["Enums"]["notification_type"]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_notification_events_appointment_workspace_fkey"
            columns: ["appointment_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "appointment_notification_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_payments: {
        Row: {
          amount: number
          appointment_id: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          paid_at: string
          tip_amount: number
          voids_payment_id: string | null
          workspace_id: string
        }
        Insert: {
          amount: number
          appointment_id?: string | null
          created_at?: string
          created_by?: string | null
          currency: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          paid_at?: string
          tip_amount?: number
          voids_payment_id?: string | null
          workspace_id: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          paid_at?: string
          tip_amount?: number
          voids_payment_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_payments_appointment_id_workspace_id_fkey"
            columns: ["appointment_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "appointment_payments_voids_payment_id_fkey"
            columns: ["voids_payment_id"]
            isOneToOne: true
            referencedRelation: "appointment_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_payments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_series: {
        Row: {
          created_at: string
          customer_id: string | null
          id: string
          interval_weeks: number
          occurrence_count: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          id?: string
          interval_weeks: number
          occurrence_count: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          id?: string
          interval_weeks?: number
          occurrence_count?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_series_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_series_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_services: {
        Row: {
          appointment_id: string
          buffer_after_minutes_snapshot: number
          buffer_before_minutes_snapshot: number
          created_at: string
          currency_snapshot: string
          duration_minutes_snapshot: number
          list_price_amount_snapshot: number | null
          position: number
          price_amount_snapshot: number
          service_id: string | null
          service_name_snapshot: string
          workspace_id: string
        }
        Insert: {
          appointment_id: string
          buffer_after_minutes_snapshot?: number
          buffer_before_minutes_snapshot?: number
          created_at?: string
          currency_snapshot: string
          duration_minutes_snapshot: number
          list_price_amount_snapshot?: number | null
          position: number
          price_amount_snapshot: number
          service_id?: string | null
          service_name_snapshot: string
          workspace_id: string
        }
        Update: {
          appointment_id?: string
          buffer_after_minutes_snapshot?: number
          buffer_before_minutes_snapshot?: number
          created_at?: string
          currency_snapshot?: string
          duration_minutes_snapshot?: number
          list_price_amount_snapshot?: number | null
          position?: number
          price_amount_snapshot?: number
          service_id?: string | null
          service_name_snapshot?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_services_appointment_id_workspace_id_fkey"
            columns: ["appointment_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "appointment_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_series_id: string | null
          buffer_after_minutes_snapshot: number
          buffer_before_minutes_snapshot: number
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          confirmed_at: string | null
          created_at: string
          currency_snapshot: string
          customer_id: string | null
          customer_locale: string
          customer_note: string | null
          customer_notification_consent_at: string | null
          discount_percent: number | null
          duration_minutes_snapshot: number
          email_revision: number
          ends_at: string
          id: string
          list_price_amount_snapshot: number | null
          location_id: string | null
          master_note: string | null
          occupied_range: unknown
          overlap_allowed: boolean
          paid_amount: number
          price_amount_snapshot: number
          service_id: string | null
          service_name_snapshot: string
          source: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          appointment_series_id?: string | null
          buffer_after_minutes_snapshot?: number
          buffer_before_minutes_snapshot?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency_snapshot: string
          customer_id?: string | null
          customer_locale?: string
          customer_note?: string | null
          customer_notification_consent_at?: string | null
          discount_percent?: number | null
          duration_minutes_snapshot: number
          email_revision?: number
          ends_at: string
          id?: string
          list_price_amount_snapshot?: number | null
          location_id?: string | null
          master_note?: string | null
          occupied_range: unknown
          overlap_allowed?: boolean
          paid_amount?: number
          price_amount_snapshot: number
          service_id?: string | null
          service_name_snapshot: string
          source: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          appointment_series_id?: string | null
          buffer_after_minutes_snapshot?: number
          buffer_before_minutes_snapshot?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency_snapshot?: string
          customer_id?: string | null
          customer_locale?: string
          customer_note?: string | null
          customer_notification_consent_at?: string | null
          discount_percent?: number | null
          duration_minutes_snapshot?: number
          email_revision?: number
          ends_at?: string
          id?: string
          list_price_amount_snapshot?: number | null
          location_id?: string | null
          master_note?: string | null
          occupied_range?: unknown
          overlap_allowed?: boolean
          paid_amount?: number
          price_amount_snapshot?: number
          service_id?: string | null
          service_name_snapshot?: string
          source?: Database["public"]["Enums"]["appointment_source"]
          starts_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_appointment_series_id_fkey"
            columns: ["appointment_series_id"]
            isOneToOne: false
            referencedRelation: "appointment_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_customer_same_workspace_fkey"
            columns: ["workspace_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "appointments_location_same_workspace_fkey"
            columns: ["workspace_id", "location_id"]
            isOneToOne: false
            referencedRelation: "workspace_locations"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_same_workspace_fkey"
            columns: ["workspace_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "appointments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_breaks: {
        Row: {
          availability_rule_id: string
          end_local_time: string
          id: string
          start_local_time: string
        }
        Insert: {
          availability_rule_id: string
          end_local_time: string
          id?: string
          start_local_time: string
        }
        Update: {
          availability_rule_id?: string
          end_local_time?: string
          id?: string
          start_local_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_breaks_availability_rule_id_fkey"
            columns: ["availability_rule_id"]
            isOneToOne: false
            referencedRelation: "availability_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_date_overrides: {
        Row: {
          created_at: string
          end_local_time: string | null
          id: string
          override_kind: string
          start_local_time: string | null
          updated_at: string
          work_date: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          end_local_time?: string | null
          id?: string
          override_kind: string
          start_local_time?: string | null
          updated_at?: string
          work_date: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          end_local_time?: string | null
          id?: string
          override_kind?: string
          start_local_time?: string | null
          updated_at?: string
          work_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_date_overrides_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_exceptions: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          kind: Database["public"]["Enums"]["availability_exception_kind"]
          reason: string | null
          starts_at: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          kind: Database["public"]["Enums"]["availability_exception_kind"]
          reason?: string | null
          starts_at: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["availability_exception_kind"]
          reason?: string | null
          starts_at?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_exceptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_rules: {
        Row: {
          created_at: string
          day_of_week: number
          end_local_time: string
          id: string
          is_active: boolean
          start_local_time: string
          updated_at: string
          valid_from: string
          valid_until: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          end_local_time: string
          id?: string
          is_active?: boolean
          start_local_time: string
          updated_at?: string
          valid_from: string
          valid_until?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_local_time?: string
          id?: string
          is_active?: boolean
          start_local_time?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_rules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_decision_email_outbox: {
        Row: {
          appointment_id: string
          attempts: number
          created_at: string
          customer_name: string | null
          decision: string
          delivery_occurred_at: string | null
          delivery_status: string | null
          event_key: string | null
          event_revision: number
          finalized_at: string | null
          first_prepared_at: string | null
          id: string
          last_error: string | null
          locale: string
          next_attempt_at: string
          occurrences: Json
          processing_at: string | null
          provider_accepted_at: string | null
          provider_message_id: string | null
          recipient: string
          service_name: string
          starts_at: string
          status: string
          timezone: string
          workspace_id: string
          workspace_name: string
        }
        Insert: {
          appointment_id: string
          attempts?: number
          created_at?: string
          customer_name?: string | null
          decision: string
          delivery_occurred_at?: string | null
          delivery_status?: string | null
          event_key?: string | null
          event_revision?: number
          finalized_at?: string | null
          first_prepared_at?: string | null
          id?: string
          last_error?: string | null
          locale: string
          next_attempt_at?: string
          occurrences?: Json
          processing_at?: string | null
          provider_accepted_at?: string | null
          provider_message_id?: string | null
          recipient: string
          service_name: string
          starts_at: string
          status?: string
          timezone: string
          workspace_id: string
          workspace_name: string
        }
        Update: {
          appointment_id?: string
          attempts?: number
          created_at?: string
          customer_name?: string | null
          decision?: string
          delivery_occurred_at?: string | null
          delivery_status?: string | null
          event_key?: string | null
          event_revision?: number
          finalized_at?: string | null
          first_prepared_at?: string | null
          id?: string
          last_error?: string | null
          locale?: string
          next_attempt_at?: string
          occurrences?: Json
          processing_at?: string | null
          provider_accepted_at?: string | null
          provider_message_id?: string | null
          recipient?: string
          service_name?: string
          starts_at?: string
          status?: string
          timezone?: string
          workspace_id?: string
          workspace_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_decision_email_outbox_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_decision_email_outbox_appointment_id_workspace_id_fkey"
            columns: ["appointment_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "booking_decision_email_outbox_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_links: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          slug: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          slug: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          slug?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_links_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          anonymized_at: string | null
          auth_user_id: string | null
          created_at: string
          email: string | null
          id: string
          last_visit_at: string | null
          marketing_consent_at: string | null
          name: string
          normalized_email: string | null
          normalized_phone: string | null
          notes: string | null
          phone: string | null
          regular_discount_percent: number | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          anonymized_at?: string | null
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          last_visit_at?: string | null
          marketing_consent_at?: string | null
          name: string
          normalized_email?: string | null
          normalized_phone?: string | null
          notes?: string | null
          phone?: string | null
          regular_discount_percent?: number | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          anonymized_at?: string | null
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          last_visit_at?: string | null
          marketing_consent_at?: string | null
          name?: string
          normalized_email?: string | null
          normalized_phone?: string | null
          notes?: string | null
          phone?: string | null
          regular_discount_percent?: number | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      eet_messages: {
        Row: {
          amount: number
          attempts: number
          available_at: string
          confirmed_at: string | null
          created_at: string
          eic: string
          environment: Database["public"]["Enums"]["eet_environment"]
          error_code: number | null
          error_message: string | null
          first_sent_at: string | null
          id: string
          last_message_uuid: string | null
          payment_id: string
          pok: string | null
          processing_at: string | null
          receipt_number: string
          register_id: string
          sale_at: string
          status: Database["public"]["Enums"]["eet_message_status"]
          unit_id: number
          warnings: Json
          workspace_id: string
        }
        Insert: {
          amount: number
          attempts?: number
          available_at?: string
          confirmed_at?: string | null
          created_at?: string
          eic: string
          environment: Database["public"]["Enums"]["eet_environment"]
          error_code?: number | null
          error_message?: string | null
          first_sent_at?: string | null
          id?: string
          last_message_uuid?: string | null
          payment_id: string
          pok?: string | null
          processing_at?: string | null
          receipt_number: string
          register_id: string
          sale_at: string
          status?: Database["public"]["Enums"]["eet_message_status"]
          unit_id: number
          warnings?: Json
          workspace_id: string
        }
        Update: {
          amount?: number
          attempts?: number
          available_at?: string
          confirmed_at?: string | null
          created_at?: string
          eic?: string
          environment?: Database["public"]["Enums"]["eet_environment"]
          error_code?: number | null
          error_message?: string | null
          first_sent_at?: string | null
          id?: string
          last_message_uuid?: string | null
          payment_id?: string
          pok?: string | null
          processing_at?: string | null
          receipt_number?: string
          register_id?: string
          sale_at?: string
          status?: Database["public"]["Enums"]["eet_message_status"]
          unit_id?: number
          warnings?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eet_messages_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "appointment_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eet_messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      eet_settings: {
        Row: {
          certificate_eic: string | null
          certificate_not_after: string | null
          certificate_secret_id: string | null
          created_at: string
          eic: string
          enabled: boolean
          environment: Database["public"]["Enums"]["eet_environment"]
          next_receipt_number: number
          register_id: string
          unit_id: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          certificate_eic?: string | null
          certificate_not_after?: string | null
          certificate_secret_id?: string | null
          created_at?: string
          eic: string
          enabled?: boolean
          environment?: Database["public"]["Enums"]["eet_environment"]
          next_receipt_number?: number
          register_id?: string
          unit_id: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          certificate_eic?: string | null
          certificate_not_after?: string | null
          certificate_secret_id?: string | null
          created_at?: string
          eic?: string
          enabled?: boolean
          environment?: Database["public"]["Enums"]["eet_environment"]
          next_receipt_number?: number
          register_id?: string
          unit_id?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eet_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      master_push_devices: {
        Row: {
          app_version: string | null
          created_at: string
          disabled_at: string | null
          disabled_reason: string | null
          expo_push_token: string
          id: string
          last_registered_at: string
          platform: string
          user_id: string
        }
        Insert: {
          app_version?: string | null
          created_at?: string
          disabled_at?: string | null
          disabled_reason?: string | null
          expo_push_token: string
          id?: string
          last_registered_at?: string
          platform: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          disabled_at?: string | null
          disabled_reason?: string | null
          expo_push_token?: string
          id?: string
          last_registered_at?: string
          platform?: string
          user_id?: string
        }
        Relationships: []
      }
      master_push_outbox: {
        Row: {
          appointment_id: string | null
          attempts: number
          available_at: string
          created_at: string
          event: string
          event_key: string
          finalized_at: string | null
          id: string
          last_error: string | null
          local_date: string | null
          processing_at: string | null
          status: string
          ticket_count: number
          workspace_id: string
        }
        Insert: {
          appointment_id?: string | null
          attempts?: number
          available_at?: string
          created_at?: string
          event: string
          event_key: string
          finalized_at?: string | null
          id?: string
          last_error?: string | null
          local_date?: string | null
          processing_at?: string | null
          status?: string
          ticket_count?: number
          workspace_id: string
        }
        Update: {
          appointment_id?: string | null
          attempts?: number
          available_at?: string
          created_at?: string
          event?: string
          event_key?: string
          finalized_at?: string | null
          id?: string
          last_error?: string | null
          local_date?: string | null
          processing_at?: string | null
          status?: string
          ticket_count?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_push_outbox_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "master_push_outbox_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      master_push_preferences: {
        Row: {
          close_day_enabled: boolean
          morning_summary_enabled: boolean
          updated_at: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          close_day_enabled?: boolean
          morning_summary_enabled?: boolean
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          close_day_enabled?: boolean
          morning_summary_enabled?: boolean
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_push_preferences_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_jobs: {
        Row: {
          appointment_id: string
          attempts: number
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          id: string
          last_error: string | null
          recipient: string
          scheduled_for: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_job_status"]
          type: Database["public"]["Enums"]["notification_type"]
          workspace_id: string
        }
        Insert: {
          appointment_id: string
          attempts?: number
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          last_error?: string | null
          recipient: string
          scheduled_for: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_job_status"]
          type: Database["public"]["Enums"]["notification_type"]
          workspace_id: string
        }
        Update: {
          appointment_id?: string
          attempts?: number
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          last_error?: string | null
          recipient?: string
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_job_status"]
          type?: Database["public"]["Enums"]["notification_type"]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_jobs_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_jobs_appointment_same_workspace_fkey"
            columns: ["workspace_id", "appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "notification_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_integration_budget_alerts: {
        Row: {
          attempts: number
          claimed_at: string | null
          created_at: string
          id: string
          limit_amount: number
          period_start: string
          period_type: string
          provider: string
          sent_at: string | null
          status: string
          threshold: number
          used_amount: number
        }
        Insert: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          id?: string
          limit_amount: number
          period_start: string
          period_type: string
          provider: string
          sent_at?: string | null
          status?: string
          threshold: number
          used_amount: number
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          id?: string
          limit_amount?: number
          period_start?: string
          period_type?: string
          provider?: string
          sent_at?: string | null
          status?: string
          threshold?: number
          used_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "platform_integration_budget_alerts_provider_fkey"
            columns: ["provider"]
            isOneToOne: false
            referencedRelation: "platform_integration_budgets"
            referencedColumns: ["provider"]
          },
        ]
      }
      platform_integration_budgets: {
        Row: {
          daily_limit: number | null
          enabled: boolean
          kill_switch: boolean
          monthly_limit: number | null
          provider: string
          updated_at: string
          usage_unit: string
        }
        Insert: {
          daily_limit?: number | null
          enabled?: boolean
          kill_switch?: boolean
          monthly_limit?: number | null
          provider: string
          updated_at?: string
          usage_unit: string
        }
        Update: {
          daily_limit?: number | null
          enabled?: boolean
          kill_switch?: boolean
          monthly_limit?: number | null
          provider?: string
          updated_at?: string
          usage_unit?: string
        }
        Relationships: []
      }
      platform_integration_usage: {
        Row: {
          actual_amount: number | null
          created_at: string
          id: string
          provider: string
          reserved_amount: number
          settled_at: string | null
        }
        Insert: {
          actual_amount?: number | null
          created_at?: string
          id?: string
          provider: string
          reserved_amount: number
          settled_at?: string | null
        }
        Update: {
          actual_amount?: number | null
          created_at?: string
          id?: string
          provider?: string
          reserved_amount?: number
          settled_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_integration_usage_provider_fkey"
            columns: ["provider"]
            isOneToOne: false
            referencedRelation: "platform_integration_budgets"
            referencedColumns: ["provider"]
          },
        ]
      }
      public_booking_requests: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string
          response: Json | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          idempotency_key: string
          response?: Json | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string
          response?: Json | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_booking_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      service_translation_requests: {
        Row: {
          created_at: string
          id: number
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: never
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: never
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_translation_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          archived_at: string | null
          booking_interval_minutes: number | null
          buffer_after_minutes: number
          buffer_before_minutes: number
          category: string | null
          created_at: string
          currency: string
          description: string | null
          duration_minutes: number
          id: string
          is_active: boolean
          name: string
          price_amount: number
          sort_order: number
          source_locale: "en" | "cz" | "sk" | "ru" | "uk"
          translations: Json
          updated_at: string
          workspace_id: string
        }
        Insert: {
          archived_at?: string | null
          booking_interval_minutes?: number | null
          buffer_after_minutes?: number
          buffer_before_minutes?: number
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          duration_minutes: number
          id?: string
          is_active?: boolean
          name: string
          price_amount: number
          sort_order?: number
          source_locale?: "en" | "cz" | "sk" | "ru" | "uk"
          translations?: Json
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          booking_interval_minutes?: number | null
          buffer_after_minutes?: number
          buffer_before_minutes?: number
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          price_amount?: number
          sort_order?: number
          source_locale?: "en" | "cz" | "sk" | "ru" | "uk"
          translations?: Json
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      waiting_list_entries: {
        Row: {
          appointment_id: string | null
          created_at: string
          customer_email: string | null
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          desired_date: string
          desired_time_from: string | null
          desired_time_to: string | null
          id: string
          note: string | null
          service_id: string
          source_appointment_id: string | null
          status: Database["public"]["Enums"]["waiting_list_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          appointment_id?: string | null
          created_at?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name: string
          customer_phone?: string | null
          desired_date: string
          desired_time_from?: string | null
          desired_time_to?: string | null
          id?: string
          note?: string | null
          service_id: string
          source_appointment_id?: string | null
          status?: Database["public"]["Enums"]["waiting_list_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string | null
          desired_date?: string
          desired_time_from?: string | null
          desired_time_to?: string | null
          id?: string
          note?: string | null
          service_id?: string
          source_appointment_id?: string | null
          status?: Database["public"]["Enums"]["waiting_list_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waiting_list_entries_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiting_list_entries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiting_list_entries_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiting_list_entries_source_appointment_id_fkey"
            columns: ["source_appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiting_list_entries_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      waiting_list_entry_events: {
        Row: {
          actor_user_id: string | null
          appointment_id: string | null
          created_at: string
          entry_id: string
          from_status: Database["public"]["Enums"]["waiting_list_status"] | null
          id: string
          to_status: Database["public"]["Enums"]["waiting_list_status"]
        }
        Insert: {
          actor_user_id?: string | null
          appointment_id?: string | null
          created_at?: string
          entry_id: string
          from_status?:
            | Database["public"]["Enums"]["waiting_list_status"]
            | null
          id?: string
          to_status: Database["public"]["Enums"]["waiting_list_status"]
        }
        Update: {
          actor_user_id?: string | null
          appointment_id?: string | null
          created_at?: string
          entry_id?: string
          from_status?:
            | Database["public"]["Enums"]["waiting_list_status"]
            | null
          id?: string
          to_status?: Database["public"]["Enums"]["waiting_list_status"]
        }
        Relationships: [
          {
            foreignKeyName: "waiting_list_entry_events_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiting_list_entry_events_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "waiting_list_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_locations: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          color: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_locations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          booking_interval_minutes: number
          created_at: string
          id: string
          locale: string
          name: string
          public_about: string | null
          public_address: string | null
          public_booking_auto_confirm: boolean
          public_booking_min_notice_minutes: number
          public_cancellation_policy: string | null
          public_instagram_handle: string | null
          slug: string
          status: Database["public"]["Enums"]["workspace_status"]
          timezone: string
          updated_at: string
        }
        Insert: {
          booking_interval_minutes?: number
          created_at?: string
          id?: string
          locale?: string
          name: string
          public_about?: string | null
          public_address?: string | null
          public_booking_auto_confirm?: boolean
          public_booking_min_notice_minutes?: number
          public_cancellation_policy?: string | null
          public_instagram_handle?: string | null
          slug: string
          status?: Database["public"]["Enums"]["workspace_status"]
          timezone?: string
          updated_at?: string
        }
        Update: {
          booking_interval_minutes?: number
          created_at?: string
          id?: string
          locale?: string
          name?: string
          public_about?: string | null
          public_address?: string | null
          public_booking_auto_confirm?: boolean
          public_booking_min_notice_minutes?: number
          public_cancellation_policy?: string | null
          public_instagram_handle?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["workspace_status"]
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      anonymize_master_customer: {
        Args: { p_customer_id: string; p_workspace_id: string }
        Returns: undefined
      }
      bootstrap_master_workspace: {
        Args: {
          p_booking_interval_minutes?: number
          p_duration_minutes: number
          p_end_local_time: string
          p_locale: string
          p_name: string
          p_price_amount: number
          p_service_name: string
          p_slug: string
          p_start_local_time: string
          p_working_days: number[]
        }
        Returns: Json
      }
      cancel_master_appointment_series_future: {
        Args: { p_appointment_id: string; p_workspace_id: string }
        Returns: Json
      }
      check_public_booking_request: { Args: never; Returns: undefined }
      checkout_master_appointment: {
        Args: {
          p_amount: number
          p_appointment_id: string
          p_lines: Json
          p_method?: Database["public"]["Enums"]["payment_method"]
          p_tip_amount?: number
        }
        Returns: Json
      }
      claim_booking_decision_emails: {
        Args: { p_batch_size?: number }
        Returns: {
          attempts: number
          decision: string
          id: string
          locale: string
          recipient: string
          service_name: string
          starts_at: string
          timezone: string
          workspace_name: string
        }[]
      }
      claim_booking_decision_emails_for_delivery: {
        Args: { p_batch_size?: number; p_recipient_allowlist?: string[] }
        Returns: {
          attempts: number
          currency: string
          decision: string
          duration_minutes: number
          id: string
          locale: string
          price_amount: number
          recipient: string
          service_name: string
          starts_at: string
          timezone: string
          workspace_name: string
        }[]
      }
      claim_eet_messages: {
        Args: { p_batch_size?: number }
        Returns: {
          attempts: number
          id: string
        }[]
      }
      claim_master_push_jobs: {
        Args: { p_batch_size?: number }
        Returns: {
          attempts: number
          id: string
        }[]
      }
      claim_platform_integration_budget_alerts: {
        Args: { p_batch_size?: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          created_at: string
          id: string
          limit_amount: number
          period_start: string
          period_type: string
          provider: string
          sent_at: string | null
          status: string
          threshold: number
          used_amount: number
        }[]
        SetofOptions: {
          from: "*"
          to: "platform_integration_budget_alerts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_service_translation_request: {
        Args: { p_user_id: string; p_workspace_id: string }
        Returns: Json
      }
      clear_master_availability_date_override: {
        Args: { p_date: string; p_workspace_id: string }
        Returns: Json
      }
      create_customer_appointment_link: {
        Args: {
          p_appointment_id: string
          p_customer_consent_confirmed: boolean
        }
        Returns: Json
      }
      create_master_availability_block: {
        Args: {
          p_date: string
          p_end_local_time: string
          p_reason?: string
          p_start_local_time: string
          p_workspace_id: string
        }
        Returns: Json
      }
      create_master_booking: {
        Args: {
          p_customer_id?: string
          p_duration_minutes?: number
          p_email?: string
          p_idempotency_key: string
          p_master_note?: string
          p_name?: string
          p_phone?: string
          p_price_amount?: number
          p_service_id: string
          p_starts_at: string
          p_workspace_id: string
        }
        Returns: Json
      }
      create_master_booking_with_services: {
        Args: {
          p_customer_id?: string
          p_discount_percent?: number
          p_duration_minutes?: number[]
          p_email?: string
          p_idempotency_key: string
          p_master_note?: string
          p_name?: string
          p_phone?: string
          p_price_amounts?: number[]
          p_service_ids: string[]
          p_starts_at: string
          p_workspace_id: string
        }
        Returns: Json
      }
      create_master_customerless_appointment: {
        Args: {
          p_allow_overlap?: boolean
          p_duration_minutes: number
          p_idempotency_key: string
          p_location_id?: string
          p_master_note?: string
          p_starts_at: string
          p_title: string
          p_workspace_id: string
        }
        Returns: string
      }
      create_master_recurring_bookings: {
        Args: {
          p_customer_id?: string
          p_discount_percent?: number
          p_duration_minutes?: number[]
          p_email?: string
          p_excluded_dates?: string[]
          p_idempotency_key: string
          p_interval_weeks: number
          p_master_note?: string
          p_name?: string
          p_occurrence_count: number
          p_phone?: string
          p_price_amounts?: number[]
          p_service_ids: string[]
          p_starts_at: string
          p_workspace_id: string
        }
        Returns: Json
      }
      create_master_waiting_list_customer: {
        Args: {
          p_customer_email: string
          p_customer_name: string
          p_customer_phone: string
          p_desired_date: string
          p_desired_time_from?: string
          p_desired_time_to?: string
          p_note?: string
          p_service_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      create_master_waiting_list_entry: {
        Args: {
          p_customer_email?: string
          p_customer_id?: string
          p_customer_name: string
          p_customer_phone?: string
          p_desired_date: string
          p_desired_time_from?: string
          p_desired_time_to?: string
          p_note?: string
          p_service_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      create_public_booking: {
        Args: {
          p_customer_note?: string
          p_email: string
          p_idempotency_key?: string
          p_locale?: string
          p_name: string
          p_phone: string
          p_service_id: string
          p_slug: string
          p_starts_at: string
        }
        Returns: Json
      }
      create_public_booking_with_services: {
        Args: {
          p_customer_note?: string
          p_email: string
          p_idempotency_key?: string
          p_locale?: string
          p_name: string
          p_phone: string
          p_service_ids: string[]
          p_slug: string
          p_starts_at: string
        }
        Returns: Json
      }
      defer_booking_decision_email_for_budget: {
        Args: { p_id: string }
        Returns: undefined
      }
      delete_master_appointment: {
        Args: { p_appointment_id: string; p_workspace_id: string }
        Returns: undefined
      }
      delete_master_availability_block: {
        Args: { p_block_id: string; p_workspace_id: string }
        Returns: Json
      }
      delete_master_customerless_appointment: {
        Args: { p_appointment_id: string; p_workspace_id: string }
        Returns: undefined
      }
      delete_my_account: {
        Args: { p_confirmation: string }
        Returns: undefined
      }
      enforce_public_booking_quota: {
        Args: { p_workspace_id: string }
        Returns: undefined
      }
      enqueue_master_day_pushes: {
        Args: { p_now?: string; p_workspace_id?: string }
        Returns: number
      }
      finish_booking_decision_email: {
        Args: {
          p_error?: string
          p_id: string
          p_retryable?: boolean
          p_success: boolean
        }
        Returns: string
      }
      finish_booking_email_delivery: {
        Args: {
          p_attempt: number
          p_error?: string
          p_id: string
          p_provider_message_id?: string
          p_retryable?: boolean
          p_success: boolean
        }
        Returns: string
      }
      finish_eet_message: {
        Args: {
          p_attempt: number
          p_error_code?: number
          p_error_message?: string
          p_id: string
          p_message_uuid: string
          p_outcome: string
          p_pok?: string
          p_warnings?: Json
        }
        Returns: undefined
      }
      finish_master_push: {
        Args: {
          p_attempt: number
          p_error?: string
          p_id: string
          p_invalid_tokens?: string[]
          p_retryable?: boolean
          p_success: boolean
          p_ticket_count?: number
        }
        Returns: string
      }
      finish_platform_integration_budget_alert: {
        Args: { p_alert_id: string; p_sent: boolean }
        Returns: undefined
      }
      get_customer_appointment: { Args: { p_token: string }; Returns: Json }
      get_data_retention_status: { Args: never; Returns: Json }
      get_email_queue_health: { Args: never; Returns: Json }
      get_master_available_slots: {
        Args: { p_date: string; p_service_id: string; p_workspace_id: string }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      get_master_available_slots_for_services: {
        Args: {
          p_date: string
          p_duration_minutes?: number
          p_service_ids: string[]
          p_workspace_id: string
        }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      get_master_customer_profile: {
        Args: { p_customer_id: string; p_workspace_id: string }
        Returns: {
          completed_visits: number
          email: string | null
          id: string
          last_completed_visit_at: string | null
          name: string
          notes: string | null
          phone: string | null
          regular_discount_percent: number | null
        }[]
      }
      get_master_eet_settings: {
        Args: { p_workspace_id: string }
        Returns: Json
      }
      get_master_finance_report: {
        Args: {
          p_as_of?: string
          p_from_date: string
          p_to_date: string
          p_workspace_id: string
        }
        Returns: Json
      }
      get_master_month_available_slots: {
        Args: {
          p_month_start: string
          p_service_id: string
          p_workspace_id: string
        }
        Returns: {
          available_date: string
          ends_at: string
          starts_at: string
        }[]
      }
      get_master_push_preferences: {
        Args: { p_workspace_id: string }
        Returns: Json
      }
      get_master_reschedule_slot_options: {
        Args: {
          p_appointment_id: string
          p_date: string
          p_duration_minutes?: number
          p_workspace_id: string
        }
        Returns: {
          ends_at: string
          on_booking_grid: boolean
          starts_at: string
        }[]
      }
      get_master_reschedule_slots: {
        Args: {
          p_appointment_id: string
          p_date: string
          p_workspace_id: string
        }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      get_master_slot_options_for_services: {
        Args: {
          p_date: string
          p_duration_minutes?: number
          p_service_ids: string[]
          p_workspace_id: string
        }
        Returns: {
          ends_at: string
          on_booking_grid: boolean
          starts_at: string
        }[]
      }
      get_public_available_days: {
        Args: {
          p_days?: number
          p_from: string
          p_service_ids: string[]
          p_slug: string
        }
        Returns: {
          day: string
          first_starts_at: string
          slot_count: number
        }[]
      }
      get_public_available_slots: {
        Args: { p_date: string; p_service_id: string; p_slug: string }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      get_public_available_slots_for_services: {
        Args: { p_date: string; p_service_ids: string[]; p_slug: string }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      get_public_booking_context: { Args: { p_slug: string }; Returns: Json }
      is_workspace_member: {
        Args: { target_workspace_id: string }
        Returns: boolean
      }
      list_master_appointment_emails: {
        Args: { p_appointment_id: string; p_workspace_id: string }
        Returns: {
          created_at: string
          event_type: string
          id: string
          state: string
        }[]
      }
      list_master_appointment_payments: {
        Args: { p_appointment_id: string }
        Returns: Json
      }
      list_master_appointment_series_future: {
        Args: { p_appointment_id: string; p_workspace_id: string }
        Returns: {
          ends_at: string
          id: string
          service_name: string
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }[]
      }
      list_master_appointment_services: {
        Args: { p_appointment_id: string; p_workspace_id: string }
        Returns: {
          currency: string
          duration_minutes: number
          list_price_amount: number | null
          position: number
          price_amount: number
          service_id: string | null
          service_name: string
        }[]
      }
      list_master_appointments: {
        Args: { p_from_date: string; p_to_date: string; p_workspace_id: string }
        Returns: {
          appointment_series_id: string
          currency: string
          customer_id: string | null
          customer_name: string
          discount_percent: number | null
          duration_minutes: number
          ends_at: string
          id: string
          is_new_customer: boolean
          is_returning_customer: boolean
          list_price_amount: number | null
          location_id: string | null
          master_note: string
          occupied_ends_at: string
          occupied_starts_at: string
          paid_amount: number
          price_amount: number
          service_name: string
          source: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }[]
      }
      list_master_availability_blocks: {
        Args: { p_from_date: string; p_to_date: string; p_workspace_id: string }
        Returns: {
          ends_at: string
          id: string
          reason: string
          starts_at: string
        }[]
      }
      list_master_customer_directory: {
        Args: { p_search?: string; p_workspace_id: string }
        Returns: {
          completed_visits: number
          email: string | null
          id: string
          last_completed_visit_at: string | null
          name: string
          notes: string | null
          phone: string | null
          regular_discount_percent: number | null
        }[]
      }
      list_master_customer_history: {
        Args: { p_customer_id: string; p_workspace_id: string }
        Returns: {
          currency: string
          customer_id: string
          customer_name: string
          discount_percent: number | null
          duration_minutes: number
          ends_at: string
          id: string
          list_price_amount: number | null
          master_note: string
          paid_amount: number
          price_amount: number
          service_name: string
          source: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }[]
      }
      list_master_customers: {
        Args: { p_search?: string; p_workspace_id: string }
        Returns: {
          email: string
          id: string
          name: string
          phone: string
          regular_discount_percent: number | null
        }[]
      }
      list_master_pending_booking_requests: {
        Args: { p_workspace_id: string }
        Returns: {
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          duration_minutes: number
          ends_at: string
          id: string
          service_name: string
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }[]
      }
      list_master_shareable_free_slots: {
        Args: { p_from_date: string; p_to_date: string; p_workspace_id: string }
        Returns: {
          available_date: string
          ends_at: string
          starts_at: string
        }[]
      }
      list_master_waiting_list: {
        Args: { p_workspace_id: string }
        Returns: {
          appointment_id: string
          created_at: string
          customer_email: string | null
          customer_id: string
          customer_name: string
          customer_phone: string | null
          desired_date: string
          desired_time_from: string
          desired_time_to: string
          duration_minutes: number
          id: string
          note: string
          service_id: string
          service_name: string
          status: Database["public"]["Enums"]["waiting_list_status"]
        }[]
      }
      list_master_waiting_list_matches: {
        Args: { p_cancelled_appointment_id: string; p_workspace_id: string }
        Returns: {
          customer_email: string | null
          customer_id: string
          customer_name: string
          customer_phone: string | null
          desired_date: string
          desired_time_from: string
          desired_time_to: string
          duration_minutes: number
          ends_at: string
          id: string
          note: string
          service_id: string
          service_name: string
          starts_at: string
        }[]
      }
      mark_pending_booking_emails_not_configured: {
        Args: never
        Returns: number
      }
      move_booking_request_to_waiting_list: {
        Args: { p_appointment_id: string; p_workspace_id: string }
        Returns: string
      }
      prepare_booking_email_delivery: {
        Args: { p_attempt?: number; p_id: string }
        Returns: Json
      }
      prepare_eet_message: { Args: { p_id: string }; Returns: Json }
      prepare_master_push: {
        Args: { p_attempt?: number; p_id: string; p_now?: string }
        Returns: Json
      }
      preview_master_recurring_bookings: {
        Args: {
          p_duration_minutes?: number
          p_interval_weeks: number
          p_occurrence_count: number
          p_service_ids: string[]
          p_starts_at: string
          p_workspace_id: string
        }
        Returns: {
          available: boolean
          local_date: string
          starts_at: string
        }[]
      }
      purge_expired_booking_decision_emails: { Args: never; Returns: number }
      record_booking_email_webhook: {
        Args: {
          p_event_id: string
          p_event_type: string
          p_message_id: string
          p_occurred_at: string
          p_outbox_id?: string
        }
        Returns: string
      }
      record_customer_link_share: {
        Args: {
          p_appointment_id: string
          p_error_code?: string
          p_status: Database["public"]["Enums"]["notification_delivery_status"]
        }
        Returns: undefined
      }
      record_master_appointment_payment: {
        Args: {
          p_amount: number
          p_appointment_id: string
          p_method: Database["public"]["Enums"]["payment_method"]
        }
        Returns: Json
      }
      register_master_push_device: {
        Args: { p_app_version?: string; p_platform: string; p_token: string }
        Returns: undefined
      }
      remove_all_master_waiting_list_entries: {
        Args: { p_workspace_id: string }
        Returns: number
      }
      reschedule_master_appointment: {
        Args: {
          p_allow_overlap?: boolean
          p_appointment_id: string
          p_cancel_payment?: boolean
          p_duration_minutes?: number[]
          p_starts_at: string
          p_workspace_id: string
        }
        Returns: Json
      }
      reserve_platform_integration_usage: {
        Args: { p_amount: number; p_provider: string }
        Returns: Json
      }
      run_data_retention: { Args: never; Returns: Json }
      save_master_eet_settings: {
        Args: {
          p_eic: string
          p_enabled: boolean
          p_environment?: Database["public"]["Enums"]["eet_environment"]
          p_unit_id: number
          p_workspace_id: string
        }
        Returns: Json
      }
      set_appointment_status: {
        Args: {
          p_appointment_id: string
          p_reason?: string
          p_status: Database["public"]["Enums"]["appointment_status"]
        }
        Returns: Json
      }
      set_master_appointment_discount: {
        Args: {
          p_appointment_id: string
          p_discount_amount?: number
          p_discount_percent?: number
          p_workspace_id: string
        }
        Returns: Json
      }
      set_master_appointment_durations: {
        Args: {
          p_allow_overlap?: boolean
          p_appointment_id: string
          p_duration_minutes: number[]
          p_workspace_id: string
        }
        Returns: Json
      }
      set_master_appointment_line_list_prices: {
        Args: {
          p_appointment_ids: string[]
          p_list_prices: number[]
          p_workspace_id: string
        }
        Returns: number
      }
      set_master_appointment_note: {
        Args: {
          p_appointment_id: string
          p_master_note: string
          p_workspace_id: string
        }
        Returns: Json
      }
      set_master_appointment_paid_amount: {
        Args: { p_appointment_id: string; p_paid_amount: number }
        Returns: Json
      }
      set_master_appointments_location: {
        Args: {
          p_appointment_ids: string[]
          p_location_id?: string
          p_workspace_id: string
        }
        Returns: number
      }
      set_master_availability_date_override: {
        Args: {
          p_date: string
          p_end_local_time?: string
          p_kind: string
          p_start_local_time?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      set_master_availability_date_overrides: {
        Args: { p_overrides: Json; p_workspace_id: string }
        Returns: Json
      }
      set_master_customer_regular_discount: {
        Args: {
          p_customer_id: string
          p_percent: number
          p_workspace_id: string
        }
        Returns: number
      }
      set_master_push_preferences: {
        Args: {
          p_close_day?: boolean
          p_morning_summary?: boolean
          p_workspace_id: string
        }
        Returns: Json
      }
      set_master_waiting_list_entry_status: {
        Args: {
          p_appointment_id?: string
          p_entry_id: string
          p_status: Database["public"]["Enums"]["waiting_list_status"]
          p_workspace_id: string
        }
        Returns: undefined
      }
      set_master_weekly_availability: {
        Args: { p_rules: Json; p_workspace_id: string }
        Returns: Json
      }
      settle_master_appointment: {
        Args: {
          p_amount: number
          p_appointment_id: string
          p_discount_amount?: number
          p_discount_percent?: number
          p_method?: Database["public"]["Enums"]["payment_method"]
        }
        Returns: Json
      }
      settle_platform_integration_usage: {
        Args: { p_actual_amount?: number; p_reservation_id: string }
        Returns: Json
      }
      store_eet_certificate: {
        Args: {
          p_certificate: Json
          p_certificate_eic: string
          p_not_after: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      unregister_master_push_device: {
        Args: { p_token: string }
        Returns: undefined
      }
      unsettle_master_appointment_payment: {
        Args: { p_payment_id: string }
        Returns: Json
      }
      update_customer_appointment: {
        Args: { p_action: string; p_token: string }
        Returns: Json
      }
      update_master_appointment_services: {
        Args: {
          p_allow_overlap?: boolean
          p_appointment_id: string
          p_duration_minutes?: number[]
          p_price_amounts?: number[]
          p_service_ids: string[]
          p_workspace_id: string
        }
        Returns: Json
      }
      update_master_availability_block: {
        Args: {
          p_block_id: string
          p_date: string
          p_end_local_time: string
          p_reason?: string
          p_start_local_time: string
          p_workspace_id: string
        }
        Returns: Json
      }
      update_master_customerless_appointment: {
        Args: {
          p_allow_overlap?: boolean
          p_appointment_id: string
          p_duration_minutes: number
          p_location_id?: string
          p_master_note?: string
          p_starts_at: string
          p_title: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      update_master_public_booking_notice: {
        Args: { p_notice_minutes: number; p_workspace_id: string }
        Returns: number
      }
      update_master_public_profile: {
        Args: {
          p_about?: string
          p_address?: string
          p_cancellation_policy?: string
          p_instagram_handle?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      update_master_waiting_list_entry: {
        Args: {
          p_customer_email?: string
          p_customer_id?: string
          p_customer_name: string
          p_customer_phone?: string
          p_desired_date: string
          p_desired_time_from?: string
          p_desired_time_to?: string
          p_entry_id: string
          p_note?: string
          p_service_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      update_master_workspace_preferences: {
        Args: {
          p_auto_confirm?: boolean
          p_booking_interval_minutes: number
          p_name: string
          p_notice_minutes: number
          p_slug: string
          p_workspace_id: string
        }
        Returns: Json
      }
      update_master_workspace_settings: {
        Args: {
          p_booking_interval_minutes?: number
          p_end_local_time: string
          p_name: string
          p_slug: string
          p_start_local_time: string
          p_working_days: number[]
          p_workspace_id: string
        }
        Returns: Json
      }
      update_master_workspace_settings_with_booking_notice: {
        Args: {
          p_booking_interval_minutes: number
          p_end_local_time: string
          p_name: string
          p_notice_minutes: number
          p_slug: string
          p_start_local_time: string
          p_working_days: number[]
          p_workspace_id: string
        }
        Returns: Json
      }
      verify_eet_worker_token: { Args: { p_token: string }; Returns: boolean }
      verify_master_push_worker_token: {
        Args: { p_token: string }
        Returns: boolean
      }
      void_master_appointment_payment: {
        Args: { p_payment_id: string }
        Returns: Json
      }
    }
    Enums: {
      access_token_purpose: "manage" | "cancel" | "reschedule"
      appointment_event_type:
        | "created"
        | "confirmed"
        | "rescheduled"
        | "cancelled"
        | "completed"
        | "no_show"
      appointment_source: "public_booking" | "master_created" | "imported"
      appointment_status:
        | "pending"
        | "confirmed"
        | "cancelled_by_customer"
        | "cancelled_by_master"
        | "completed"
        | "no_show"
      availability_exception_kind: "blocked" | "extra" | "modified"
      eet_environment: "playground" | "production"
      eet_message_status: "pending" | "processing" | "confirmed" | "rejected"
      notification_channel: "email" | "push"
      notification_delivery_status:
        | "manual_required"
        | "share_sheet_opened"
        | "share_sheet_failed"
      notification_job_status:
        | "pending"
        | "processing"
        | "sent"
        | "failed"
        | "cancelled"
      notification_type:
        | "confirmation"
        | "reminder"
        | "cancellation"
        | "rescheduled"
      payment_method: "cash" | "card" | "qr" | "transfer" | "unspecified"
      waiting_list_status: "active" | "booked" | "removed"
      workspace_role: "owner" | "admin" | "member"
      workspace_status: "active" | "paused" | "archived"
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
      access_token_purpose: ["manage", "cancel", "reschedule"],
      appointment_event_type: [
        "created",
        "confirmed",
        "rescheduled",
        "cancelled",
        "completed",
        "no_show",
      ],
      appointment_source: ["public_booking", "master_created", "imported"],
      appointment_status: [
        "pending",
        "confirmed",
        "cancelled_by_customer",
        "cancelled_by_master",
        "completed",
        "no_show",
      ],
      availability_exception_kind: ["blocked", "extra", "modified"],
      eet_environment: ["playground", "production"],
      eet_message_status: ["pending", "processing", "confirmed", "rejected"],
      notification_channel: ["email", "push"],
      notification_delivery_status: [
        "manual_required",
        "share_sheet_opened",
        "share_sheet_failed",
      ],
      notification_job_status: [
        "pending",
        "processing",
        "sent",
        "failed",
        "cancelled",
      ],
      notification_type: [
        "confirmation",
        "reminder",
        "cancellation",
        "rescheduled",
      ],
      payment_method: ["cash", "card", "qr", "transfer", "unspecified"],
      waiting_list_status: ["active", "booked", "removed"],
      workspace_role: ["owner", "admin", "member"],
      workspace_status: ["active", "paused", "archived"],
    },
  },
} as const
