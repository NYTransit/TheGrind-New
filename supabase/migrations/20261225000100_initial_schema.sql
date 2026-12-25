CREATE TABLE IF NOT EXISTS "analytics_events" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar,
	"event" varchar(100) NOT NULL,
	"payload_json" jsonb,
	"ts" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "attempts" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"item_id" varchar NOT NULL,
	"mode" varchar(20) NOT NULL,
	"track" varchar(20) NOT NULL,
	"served_level" integer NOT NULL,
	"started_at" timestamp NOT NULL,
	"ended_at" timestamp,
	"seconds" integer,
	"pause_seconds" integer DEFAULT 0,
	"choice" varchar(1),
	"correct" boolean,
	"timing_bucket" varchar(20),
	"level_after" integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "baseline_question_logs" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"session_id" varchar NOT NULL,
	"section" varchar(10) NOT NULL,
	"question_id" varchar NOT NULL,
	"question_number" integer NOT NULL,
	"presented_level" integer NOT NULL,
	"domain" varchar(50) NOT NULL,
	"subskill" varchar(50) NOT NULL,
	"stem_html" text NOT NULL,
	"choices_json" jsonb NOT NULL,
	"correct_choice" varchar(1) NOT NULL,
	"user_choice" varchar(1),
	"is_correct" boolean,
	"response_time_ms" integer,
	"timing_bucket" varchar(20),
	"performance_state" varchar(20),
	"level_after" integer,
	"level_change" integer,
	"started_at" timestamp NOT NULL,
	"answered_at" timestamp,
	"calculator_allowed" boolean DEFAULT false,
	"had_passage" boolean DEFAULT false,
	"passage_id" varchar,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "daily_drop_items" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"drop_id" varchar NOT NULL,
	"item_id" varchar NOT NULL,
	"order_index" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "daily_drops" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"date" timestamp NOT NULL,
	"item_count" integer NOT NULL,
	"completed" boolean DEFAULT false,
	"streak_after" integer DEFAULT 0,
	"xp_awarded" integer DEFAULT 0,
	"accuracy_percent" integer,
	"created_at" timestamp DEFAULT now(),
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "diagnostic_sessions" (
	"id" varchar PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"section" varchar(10) NOT NULL,
	"track" varchar(10) NOT NULL,
	"current_level" integer NOT NULL,
	"questions_asked" integer DEFAULT 0 NOT NULL,
	"reversal_count" integer DEFAULT 0 NOT NULL,
	"last_direction" varchar(10),
	"consecutive_mastery" integer DEFAULT 0 NOT NULL,
	"consecutive_incorrect" integer DEFAULT 0 NOT NULL,
	"consecutive_incorrect_at_level" integer DEFAULT 0 NOT NULL,
	"highest_level" integer NOT NULL,
	"lowest_level" integer NOT NULL,
	"is_complete" boolean DEFAULT false NOT NULL,
	"stop_rule" varchar(5),
	"baseline_score" integer,
	"confirm_needed_at_level" integer,
	"highest_level_unconfirmed" integer,
	"start_time" timestamp DEFAULT now() NOT NULL,
	"end_time" timestamp,
	"current_question_id" varchar,
	"saved_at" timestamp,
	"total_pause_time" integer DEFAULT 0,
	"question_start_time" timestamp,
	"answers_given" jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "entitlement_audit" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"old_state" varchar(20),
	"new_state" varchar(20) NOT NULL,
	"actor" varchar(100),
	"reason" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "entitlements" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"state" varchar(20) NOT NULL,
	"trial_ends_at" timestamp,
	"period_end" timestamp,
	"grace_until" timestamp,
	"source" varchar(20) NOT NULL,
	"last_webhook_at" timestamp,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "entitlements_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "free_mail_domains" (
	"id" serial PRIMARY KEY NOT NULL,
	"domain" varchar(100) NOT NULL,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "free_mail_domains_domain_unique" UNIQUE("domain")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "friendships" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"friend_user_id" varchar NOT NULL,
	"status" varchar(20) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "items" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bank" varchar(20) NOT NULL,
	"section" varchar(20) NOT NULL,
	"domain" varchar(50) NOT NULL,
	"subskill" varchar(50) NOT NULL,
	"level_tag" integer NOT NULL,
	"level_confidence" numeric(3, 2),
	"stem_html" text NOT NULL,
	"stem_tex" text,
	"passage_html" text,
	"choice_a" text NOT NULL,
	"choice_b" text NOT NULL,
	"choice_c" text NOT NULL,
	"choice_d" text NOT NULL,
	"correct_choice" varchar(1) NOT NULL,
	"explanation_html" text,
	"worked_solution_tex" text,
	"expected_seconds" integer,
	"calculator_allowed" boolean DEFAULT false,
	"seed_hash" varchar,
	"source" varchar(20) DEFAULT 'generated',
	"version" integer DEFAULT 1,
	"active" boolean DEFAULT true,
	"sat_score" integer,
	"purpose" varchar(50)[] DEFAULT ARRAY['practice'] NOT NULL,
	"source_bank_audit" varchar(20) DEFAULT 'daily_drop'
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "magic_tokens" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"email" varchar(255) NOT NULL,
	"user_data" jsonb,
	"used" boolean DEFAULT false,
	"used_at" timestamp,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "magic_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "passage_items" (
	"passage_id" varchar NOT NULL,
	"item_id" varchar NOT NULL,
	"order_index" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "passages" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"length_type" varchar(20) NOT NULL,
	"text_html" text NOT NULL,
	"reading_band" integer,
	"themes_json" jsonb,
	"restricted_topics_json" jsonb,
	"version" integer DEFAULT 1,
	"active" boolean DEFAULT true
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "practice_test_attempts" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" varchar NOT NULL,
	"item_id" varchar NOT NULL,
	"module_number" integer NOT NULL,
	"question_number" integer NOT NULL,
	"choice" varchar(1),
	"correct" boolean,
	"flagged" boolean DEFAULT false,
	"started_at" timestamp NOT NULL,
	"answered_at" timestamp,
	"seconds" integer,
	"calculator_used" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "practice_test_sessions" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"state" varchar(20) NOT NULL,
	"section" varchar(20) NOT NULL,
	"module_number" integer DEFAULT 1 NOT NULL,
	"route_taken" varchar(10),
	"start_time" timestamp DEFAULT now() NOT NULL,
	"end_time" timestamp,
	"break_start_time" timestamp,
	"remaining_time" integer,
	"shuffle_seed" varchar,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "referrals" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"referrer_id" varchar NOT NULL,
	"referred_user_id" varchar NOT NULL,
	"referral_code" varchar NOT NULL,
	"source" varchar DEFAULT 'link',
	"status" varchar(20) DEFAULT 'pending',
	"product_tier" varchar,
	"referrer_reward" numeric(10, 2) DEFAULT '0.00',
	"referred_reward" numeric(10, 2) DEFAULT '0.00',
	"rewarded_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "refresh_tokens" (
	"jti" varchar PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"session_id" varchar NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"revoked" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"revoked_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sat_dates" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"test_date" timestamp NOT NULL,
	"reg_deadline" timestamp NOT NULL,
	"late_deadline" timestamp NOT NULL,
	"is_future_cached" boolean DEFAULT true
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "school_domains" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"domain" varchar(100) NOT NULL,
	"school_name" varchar(200),
	"active" boolean DEFAULT true,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "school_domains_domain_unique" UNIQUE("domain")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "schools" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"city" varchar(100),
	"state" varchar(50),
	"zip" varchar(10),
	"domain_allowlist" text[],
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sessions" (
	"id" varchar PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"expires_at" timestamp NOT NULL,
	"ip_hash" varchar,
	"ua_hash" varchar
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "support_requests" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"email" varchar(200) NOT NULL,
	"category" varchar(50) NOT NULL,
	"subject" varchar(300),
	"message" text NOT NULL,
	"status" varchar(20) DEFAULT 'pending',
	"created_at" timestamp DEFAULT now(),
	"user_id" varchar
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_levels" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"track" varchar(20) NOT NULL,
	"level" integer NOT NULL,
	"xp" integer DEFAULT 0,
	"last_change_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_streaks" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"current_streak" integer DEFAULT 0,
	"longest_streak" integer DEFAULT 0,
	"last_completed_date" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" varchar(20) NOT NULL,
	"first_name" varchar(50),
	"email" varchar(255) NOT NULL,
	"school_id" varchar,
	"school_name" varchar(200),
	"zip_code" varchar(10),
	"birth_year" integer,
	"grade" varchar(20),
	"planned_sat_date" varchar(20),
	"sat_date_id" varchar,
	"sat_test_date" varchar(10),
	"sat_test_date_source" varchar(10),
	"sat_test_date_set_at" timestamp,
	"baseline_completed" boolean DEFAULT false,
	"baseline_completed_at" timestamp,
	"agree_terms" boolean DEFAULT false,
	"status" varchar(20) DEFAULT 'active',
	"registration_ip" varchar(45),
	"registration_country" varchar(100),
	"registration_region" varchar(100),
	"registration_city" varchar(100),
	"stripe_customer_id" varchar(100),
	"stripe_subscription_id" varchar(100),
	"subscription_status" varchar(20) DEFAULT 'free_trial',
	"subscription_plan" varchar(20),
	"subscription_ends_at" timestamp,
	"email_verified_at" timestamp,
	"referred_by" varchar,
	"referral_code" varchar,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attempts_user_mode_track_started_idx" ON "attempts" USING btree ("user_id","mode","track","started_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "baseline_logs_user_session_idx" ON "baseline_question_logs" USING btree ("user_id","session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "baseline_logs_session_question_idx" ON "baseline_question_logs" USING btree ("session_id","question_number");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "items_bank_level_domain_subskill_idx" ON "items" USING btree ("bank","level_tag","domain","subskill","active");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "items_purpose_level_section_idx" ON "items" USING btree ("purpose","level_tag","section","active");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "magic_tokens_email_expires_idx" ON "magic_tokens" USING btree ("email","expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "passage_items_passage_id_idx" ON "passage_items" USING btree ("passage_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "practice_test_attempts_session_idx" ON "practice_test_attempts" USING btree ("session_id");

-- Keep application tables inaccessible to browser API roles by default.
ALTER TABLE public."analytics_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."baseline_question_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."daily_drop_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."daily_drops" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."diagnostic_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."entitlement_audit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."entitlements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."free_mail_domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."friendships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."magic_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."passage_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."passages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."practice_test_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."practice_test_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."referrals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."refresh_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sat_dates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."school_domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."schools" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."support_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."user_levels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."user_streaks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."users" ENABLE ROW LEVEL SECURITY;
