CREATE TABLE "auth_login_rate_limits" (
	"key_hash" text PRIMARY KEY NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"attempts" integer NOT NULL,
	CONSTRAINT "auth_login_rate_limits_attempts_positive_check" CHECK ("auth_login_rate_limits"."attempts" > 0)
);
--> statement-breakpoint
CREATE INDEX "auth_login_rate_limits_window_started_at_idx" ON "auth_login_rate_limits" USING btree ("window_started_at");