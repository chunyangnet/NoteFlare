export type Json = unknown;

type RowBase = {
  created_at?: string;
  updated_at?: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: RowBase & {
          id: string;
          email: string | null;
          display_name: string | null;
          role: "admin" | "editor" | "viewer";
        };
        Insert: {
          id: string;
          email?: string | null;
          display_name?: string | null;
          role?: "admin" | "editor" | "viewer";
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      categories: {
        Row: RowBase & {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          sort_order: number;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [];
      };
      tags: {
        Row: RowBase & {
          id: string;
          name: string;
          slug: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
        };
        Update: Partial<Database["public"]["Tables"]["tags"]["Insert"]>;
        Relationships: [];
      };
      posts: {
        Row: RowBase & {
          id: string;
          type: "post" | "page" | "note";
          title: string;
          slug: string;
          excerpt: string;
          content_md: string;
          content_html: string | null;
          content_text: string | null;
          toc_json: Json;
          cover_url: string | null;
          status: "draft" | "published" | "scheduled" | "private" | "trash";
          visibility: "public" | "private" | "password";
          password_hash: string | null;
          author_id: string | null;
          category_id: string | null;
          published_at: string | null;
          seo_title: string | null;
          seo_description: string | null;
          allow_comments: boolean;
          comment_count: number;
          view_count: number;
          like_count: number;
        };
        Insert: {
          id?: string;
          type?: "post" | "page" | "note";
          title: string;
          slug: string;
          excerpt?: string;
          content_md?: string;
          content_html?: string | null;
          content_text?: string | null;
          toc_json?: Json;
          cover_url?: string | null;
          status?: "draft" | "published" | "scheduled" | "private" | "trash";
          visibility?: "public" | "private" | "password";
          password_hash?: string | null;
          author_id?: string | null;
          category_id?: string | null;
          published_at?: string | null;
          seo_title?: string | null;
          seo_description?: string | null;
          allow_comments?: boolean;
          comment_count?: number;
          view_count?: number;
          like_count?: number;
        };
        Update: Partial<Database["public"]["Tables"]["posts"]["Insert"]>;
        Relationships: [];
      };
      post_tags: {
        Row: {
          post_id: string;
          tag_id: string;
        };
        Insert: {
          post_id: string;
          tag_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["post_tags"]["Insert"]>;
        Relationships: [];
      };
      comments: {
        Row: RowBase & {
          id: string;
          post_id: string;
          parent_id: string | null;
          author_user_id: string | null;
          author_name: string;
          author_email_hash: string;
          author_email_encrypted: string | null;
          author_url: string | null;
          content: string;
          status: "pending" | "approved" | "spam" | "trash";
          ip_hash: string | null;
          user_agent_hash: string | null;
          moderation_reason: string | null;
          approved_by: string | null;
          approved_at: string | null;
        };
        Insert: {
          id?: string;
          post_id: string;
          parent_id?: string | null;
          author_user_id?: string | null;
          author_name: string;
          author_email_hash: string;
          author_email_encrypted?: string | null;
          author_url?: string | null;
          content: string;
          status?: "pending" | "approved" | "spam" | "trash";
          ip_hash?: string | null;
          user_agent_hash?: string | null;
          moderation_reason?: string | null;
          approved_by?: string | null;
          approved_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["comments"]["Insert"]>;
        Relationships: [];
      };
      messages: {
        Row: RowBase & {
          id: string;
          name: string;
          email_hash: string;
          email_encrypted: string | null;
          website: string | null;
          subject: string | null;
          content: string;
          status: "unread" | "read" | "archived" | "spam";
          ip_hash: string | null;
          user_agent_hash: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          email_hash: string;
          email_encrypted?: string | null;
          website?: string | null;
          subject?: string | null;
          content: string;
          status?: "unread" | "read" | "archived" | "spam";
          ip_hash?: string | null;
          user_agent_hash?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
        Relationships: [];
      };
      media: {
        Row: {
          id: string;
          bucket: string;
          path: string;
          public_url: string;
          mime_type: string;
          size_bytes: number;
          width: number | null;
          height: number | null;
          alt: string | null;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          bucket: string;
          path: string;
          public_url: string;
          mime_type: string;
          size_bytes: number;
          width?: number | null;
          height?: number | null;
          alt?: string | null;
          uploaded_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["media"]["Insert"]>;
        Relationships: [];
      };
      site_settings: {
        Row: {
          key: string;
          value_json: Json;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          key: string;
          value_json?: Json;
          updated_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["site_settings"]["Insert"]>;
        Relationships: [];
      };
      plugin_settings: {
        Row: RowBase & {
          plugin_id: string;
          enabled: boolean;
          config_json: Json;
          updated_by: string | null;
        };
        Insert: {
          plugin_id: string;
          enabled?: boolean;
          config_json?: Json;
          updated_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["plugin_settings"]["Insert"]>;
        Relationships: [];
      };
      usage_snapshots: {
        Row: {
          id: string;
          provider: "vercel" | "supabase";
          metric_key: string;
          metric_label: string;
          used_value: number;
          limit_value: number | null;
          unit: string;
          period_start: string | null;
          period_end: string | null;
          raw_json: Json | null;
          source: "api" | "sql" | "estimate" | "manual";
          created_at: string;
        };
        Insert: {
          id?: string;
          provider: "vercel" | "supabase";
          metric_key: string;
          metric_label: string;
          used_value?: number;
          limit_value?: number | null;
          unit: string;
          period_start?: string | null;
          period_end?: string | null;
          raw_json?: Json | null;
          source: "api" | "sql" | "estimate" | "manual";
        };
        Update: Partial<Database["public"]["Tables"]["usage_snapshots"]["Insert"]>;
        Relationships: [];
      };
      moderation_rules: {
        Row: RowBase & {
          id: string;
          type: "keyword" | "email_hash" | "ip_hash" | "url_domain";
          pattern: string;
          action: "pending" | "spam" | "block";
          enabled: boolean;
        };
        Insert: {
          id?: string;
          type: "keyword" | "email_hash" | "ip_hash" | "url_domain";
          pattern: string;
          action: "pending" | "spam" | "block";
          enabled?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["moderation_rules"]["Insert"]>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          target_type: string;
          target_id: string | null;
          metadata_json: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          target_type: string;
          target_id?: string | null;
          metadata_json?: Json;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      noteflare_collect_supabase_usage: {
        Args: Record<string, never>;
        Returns: Array<{
          metric_key: string;
          metric_label: string;
          used_value: number;
          limit_value: number | null;
          unit: string;
          raw_json: Json;
          source: "api" | "sql" | "estimate" | "manual";
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
