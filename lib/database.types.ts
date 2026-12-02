export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      academy: {
        Row: {
          created_at: string;
          id: string;
          logo_url: string | null;
          name: string;
          season_end: string;
          season_start: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name: string;
          season_end: string;
          season_start: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name?: string;
          season_end?: string;
          season_start?: string;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          pinned: boolean;
          squad_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          squad_id?: string | null;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          squad_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "announcements_squad_id_fkey";
            columns: ["squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance: {
        Row: {
          event_id: string;
          id: string;
          player_id: string;
          recorded_at: string;
          recorded_by: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          event_id: string;
          id?: string;
          player_id: string;
          recorded_at?: string;
          recorded_by: string;
          status: string;
        };
        Update: {
          event_id?: string;
          id?: string;
          player_id?: string;
          recorded_at?: string;
          recorded_by?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_assignments: {
        Row: {
          coach_id: string;
          created_at: string;
          id: string;
          squad_id: string;
        };
        ComputedFields: never;
        Insert: {
          coach_id: string;
          created_at?: string;
          id?: string;
          squad_id: string;
        };
        Update: {
          coach_id?: string;
          created_at?: string;
          id?: string;
          squad_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_assignments_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coach_assignments_squad_id_fkey";
            columns: ["squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
        ];
      };
      courts: {
        Row: {
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      drills: {
        Row: {
          created_at: string;
          created_by: string;
          description: string;
          duration_min: number;
          equipment: string;
          id: string;
          level: string;
          media_url: string | null;
          min_players: number;
          name: string;
          skill_focus: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          description?: string;
          duration_min: number;
          equipment?: string;
          id?: string;
          level: string;
          media_url?: string | null;
          min_players?: number;
          name: string;
          skill_focus: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          description?: string;
          duration_min?: number;
          equipment?: string;
          id?: string;
          level?: string;
          media_url?: string | null;
          min_players?: number;
          name?: string;
          skill_focus?: string;
        };
        Relationships: [
          {
            foreignKeyName: "drills_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      events: {
        Row: {
          court_id: string | null;
          created_at: string;
          created_by: string;
          ends_at: string;
          id: string;
          practice_plan_id: string | null;
          squad_id: string;
          starts_at: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          court_id?: string | null;
          created_at?: string;
          created_by: string;
          ends_at: string;
          id?: string;
          practice_plan_id?: string | null;
          squad_id: string;
          starts_at: string;
          type: string;
        };
        Update: {
          court_id?: string | null;
          created_at?: string;
          created_by?: string;
          ends_at?: string;
          id?: string;
          practice_plan_id?: string | null;
          squad_id?: string;
          starts_at?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "events_court_id_fkey";
            columns: ["court_id"];
            isOneToOne: false;
            referencedRelation: "courts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_practice_plan_fk";
            columns: ["practice_plan_id", "squad_id"];
            isOneToOne: false;
            referencedRelation: "practice_plans";
            referencedColumns: ["id", "squad_id"];
          },
          {
            foreignKeyName: "events_squad_id_fkey";
            columns: ["squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
        ];
      };
      lineups: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          libero_id: string | null;
          name: string;
          positions: NonNullable<Json>;
          receive_formations: NonNullable<Json>;
          setter_ids: string[];
          squad_id: string;
          system: Database["public"]["Enums"]["lineup_system"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          libero_id?: string | null;
          name: string;
          positions: NonNullable<Json>;
          receive_formations?: NonNullable<Json>;
          setter_ids: string[];
          squad_id: string;
          system: Database["public"]["Enums"]["lineup_system"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          libero_id?: string | null;
          name?: string;
          positions?: NonNullable<Json>;
          receive_formations?: NonNullable<Json>;
          setter_ids?: string[];
          squad_id?: string;
          system?: Database["public"]["Enums"]["lineup_system"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lineups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lineups_libero_id_fkey";
            columns: ["libero_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lineups_squad_id_fkey";
            columns: ["squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
        ];
      };
      match_events: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          match_id: string;
          payload: NonNullable<Json>;
          seq: number;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          match_id: string;
          payload?: NonNullable<Json>;
          seq: number;
          type: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          match_id?: string;
          payload?: NonNullable<Json>;
          seq?: number;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_events_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
        ];
      };
      match_player_totals: {
        Row: {
          match_id: string;
          player_id: string;
          totals: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          match_id: string;
          player_id: string;
          totals?: NonNullable<Json>;
        };
        Update: {
          match_id?: string;
          player_id?: string;
          totals?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "match_player_totals_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_player_totals_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          best_of: number;
          created_at: string;
          created_by: string;
          ended_at: string | null;
          event_id: string | null;
          first_serve: string;
          id: string;
          lineup_id: string;
          opponent_lineup_id: string | null;
          opponent_name: string | null;
          opponent_squad_id: string | null;
          set_points: number;
          squad_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          best_of?: number;
          created_at?: string;
          created_by: string;
          ended_at?: string | null;
          event_id?: string | null;
          first_serve?: string;
          id?: string;
          lineup_id: string;
          opponent_lineup_id?: string | null;
          opponent_name?: string | null;
          opponent_squad_id?: string | null;
          set_points?: number;
          squad_id: string;
          status?: string;
        };
        Update: {
          best_of?: number;
          created_at?: string;
          created_by?: string;
          ended_at?: string | null;
          event_id?: string | null;
          first_serve?: string;
          id?: string;
          lineup_id?: string;
          opponent_lineup_id?: string | null;
          opponent_name?: string | null;
          opponent_squad_id?: string | null;
          set_points?: number;
          squad_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matches_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_event_fk";
            columns: ["event_id", "squad_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id", "squad_id"];
          },
          {
            foreignKeyName: "matches_lineup_id_fkey";
            columns: ["lineup_id"];
            isOneToOne: false;
            referencedRelation: "lineups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_opponent_lineup_id_fkey";
            columns: ["opponent_lineup_id"];
            isOneToOne: false;
            referencedRelation: "lineups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_opponent_squad_id_fkey";
            columns: ["opponent_squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_squad_id_fkey";
            columns: ["squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
        ];
      };
      notes: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          player_id: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          player_id: string;
          visibility?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          player_id?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      players: {
        Row: {
          created_at: string;
          date_of_birth: string | null;
          dominant_hand: Database["public"]["Enums"]["dominant_hand"];
          full_name: string;
          height_cm: number | null;
          id: string;
          jersey_number: number | null;
          primary_position: Database["public"]["Enums"]["player_position"];
          secondary_position: Database["public"]["Enums"]["player_position"] | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date_of_birth?: string | null;
          dominant_hand?: Database["public"]["Enums"]["dominant_hand"];
          full_name: string;
          height_cm?: number | null;
          id?: string;
          jersey_number?: number | null;
          primary_position: Database["public"]["Enums"]["player_position"];
          secondary_position?: Database["public"]["Enums"]["player_position"] | null;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          date_of_birth?: string | null;
          dominant_hand?: Database["public"]["Enums"]["dominant_hand"];
          full_name?: string;
          height_cm?: number | null;
          id?: string;
          jersey_number?: number | null;
          primary_position?: Database["public"]["Enums"]["player_position"];
          secondary_position?: Database["public"]["Enums"]["player_position"] | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "players_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      practice_plan_items: {
        Row: {
          block: string;
          created_at: string;
          drill_id: string;
          duration_min: number;
          id: string;
          plan_id: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          block: string;
          created_at?: string;
          drill_id: string;
          duration_min: number;
          id?: string;
          plan_id: string;
          sort_order?: number;
        };
        Update: {
          block?: string;
          created_at?: string;
          drill_id?: string;
          duration_min?: number;
          id?: string;
          plan_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "practice_plan_items_drill_id_fkey";
            columns: ["drill_id"];
            isOneToOne: false;
            referencedRelation: "drills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_plan_items_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "practice_plans";
            referencedColumns: ["id"];
          },
        ];
      };
      practice_plans: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          name: string;
          squad_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          name: string;
          squad_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          name?: string;
          squad_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "practice_plans_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_plans_squad_id_fkey";
            columns: ["squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string;
          id: string;
          must_change_password: boolean;
          preferred_language: string;
          role: Database["public"]["Enums"]["user_role"];
          username: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          full_name: string;
          id: string;
          must_change_password?: boolean;
          preferred_language?: string;
          role: Database["public"]["Enums"]["user_role"];
          username: string;
        };
        Update: {
          created_at?: string;
          full_name?: string;
          id?: string;
          must_change_password?: boolean;
          preferred_language?: string;
          role?: Database["public"]["Enums"]["user_role"];
          username?: string;
        };
        Relationships: [];
      };
      rating_sessions: {
        Row: {
          coach_id: string;
          created_at: string;
          id: string;
          player_id: string;
          rated_on: string;
        };
        ComputedFields: never;
        Insert: {
          coach_id: string;
          created_at?: string;
          id?: string;
          player_id: string;
          rated_on?: string;
        };
        Update: {
          coach_id?: string;
          created_at?: string;
          id?: string;
          player_id?: string;
          rated_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rating_sessions_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "rating_sessions_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      ratings: {
        Row: {
          category_id: string;
          score: number;
          session_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          score: number;
          session_id: string;
        };
        Update: {
          category_id?: string;
          score?: number;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ratings_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "rubric_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ratings_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "rating_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      rubric_categories: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          level_descriptions: NonNullable<Json>;
          name: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          level_descriptions?: NonNullable<Json>;
          name: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          level_descriptions?: NonNullable<Json>;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      squad_memberships: {
        Row: {
          created_at: string;
          end_date: string | null;
          id: string;
          player_id: string;
          squad_id: string;
          start_date: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_date?: string | null;
          id?: string;
          player_id: string;
          squad_id: string;
          start_date?: string;
        };
        Update: {
          created_at?: string;
          end_date?: string | null;
          id?: string;
          player_id?: string;
          squad_id?: string;
          start_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "squad_memberships_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "squad_memberships_squad_id_fkey";
            columns: ["squad_id"];
            isOneToOne: false;
            referencedRelation: "squads";
            referencedColumns: ["id"];
          },
        ];
      };
      squads: {
        Row: {
          age_group: string;
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          age_group: string;
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          age_group?: string;
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      app_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["user_role"];
      };
      coaches_player: { Args: { target_player_id: string }; Returns: boolean };
      coaches_player_profile: { Args: { target_profile_id: string }; Returns: boolean };
      coaches_squad: { Args: { target_squad_id: string }; Returns: boolean };
      manages_event: { Args: { target_event_id: string }; Returns: boolean };
      manages_plan: { Args: { target_plan_id: string }; Returns: boolean };
      move_player: {
        Args: { target_player_id: string; target_squad_id: string };
        Returns: undefined;
      };
      own_player_id: { Args: Record<PropertyKey, never>; Returns: string };
      own_squad_id: { Args: Record<PropertyKey, never>; Returns: string };
    };
    Enums: {
      dominant_hand: "right" | "left" | "both";
      lineup_system: "5-1" | "6-2" | "4-2";
      player_position:
        | "outside_hitter"
        | "opposite"
        | "setter"
        | "middle_blocker"
        | "libero"
        | "defensive_specialist";
      user_role: "director" | "coach" | "player";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      dominant_hand: ["right", "left", "both"],
      lineup_system: ["5-1", "6-2", "4-2"],
      player_position: [
        "outside_hitter",
        "opposite",
        "setter",
        "middle_blocker",
        "libero",
        "defensive_specialist",
      ],
      user_role: ["director", "coach", "player"],
    },
  },
} as const;
