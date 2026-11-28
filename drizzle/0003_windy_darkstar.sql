CREATE TABLE "task_completion_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"priority" "task_priority" NOT NULL,
	"due_date" date,
	"estimated_duration" integer,
	"completed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "task_completion_history_estimated_duration_positive_check" CHECK ("task_completion_history"."estimated_duration" is null or "task_completion_history"."estimated_duration" > 0)
);
--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ADD COLUMN "task_title" text;--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ADD COLUMN "task_description" text;--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ADD COLUMN "task_priority" "task_priority";--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ADD COLUMN "task_due_date" date;--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ADD COLUMN "task_estimated_duration" integer;--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
UPDATE "daily_plan_tasks" AS plan_task
SET
	"task_title" = task."title",
	"task_description" = task."description",
	"task_priority" = task."priority",
	"task_due_date" = task."due_date",
	"task_estimated_duration" = task."estimated_duration"
FROM "tasks" AS task
WHERE plan_task."task_id" = task."id"
	AND plan_task."user_id" = task."user_id";--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ALTER COLUMN "task_title" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ALTER COLUMN "task_priority" SET NOT NULL;--> statement-breakpoint
INSERT INTO "task_completion_history" (
	"user_id",
	"task_id",
	"title",
	"description",
	"priority",
	"due_date",
	"estimated_duration",
	"completed_at"
)
SELECT
	"user_id",
	"id",
	"title",
	"description",
	"priority",
	"due_date",
	"estimated_duration",
	"completed_at"
FROM "tasks"
WHERE "status" = 'completed'
	AND "completed_at" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" DROP CONSTRAINT "daily_plan_tasks_task_owner_fk";--> statement-breakpoint
ALTER TABLE "task_completion_history" ADD CONSTRAINT "task_completion_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_completion_history_user_completed_idx" ON "task_completion_history" USING btree ("user_id","completed_at","id");--> statement-breakpoint
ALTER TABLE "daily_plan_tasks" ADD CONSTRAINT "daily_plan_tasks_task_estimated_duration_positive_check" CHECK ("daily_plan_tasks"."task_estimated_duration" is null or "daily_plan_tasks"."task_estimated_duration" > 0);--> statement-breakpoint
CREATE FUNCTION "set_task_completion_time"() RETURNS trigger AS $$
BEGIN
	IF NEW.status = 'completed' THEN
		IF TG_OP = 'INSERT' THEN
			NEW.completed_at := COALESCE(NEW.completed_at, now());
		ELSIF OLD.status IS DISTINCT FROM 'completed' THEN
			NEW.completed_at := COALESCE(NEW.completed_at, now());
		END IF;
	END IF;
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "tasks_set_completion_time"
BEFORE INSERT OR UPDATE OF "status" ON "tasks"
FOR EACH ROW
EXECUTE FUNCTION "set_task_completion_time"();--> statement-breakpoint
CREATE FUNCTION "record_task_completion_history"() RETURNS trigger AS $$
DECLARE
	should_record boolean := false;
BEGIN
	IF NEW.status = 'completed' THEN
		IF TG_OP = 'INSERT' THEN
			should_record := true;
		ELSIF OLD.status IS DISTINCT FROM 'completed' THEN
			should_record := true;
		END IF;
	END IF;
	IF should_record THEN
		INSERT INTO "task_completion_history" (
			"user_id",
			"task_id",
			"title",
			"description",
			"priority",
			"due_date",
			"estimated_duration",
			"completed_at"
		)
		VALUES (
			NEW.user_id,
			NEW.id,
			NEW.title,
			NEW.description,
			NEW.priority,
			NEW.due_date,
			NEW.estimated_duration,
			NEW.completed_at
		);
	END IF;
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "tasks_record_completion_history"
AFTER INSERT OR UPDATE OF "status" ON "tasks"
FOR EACH ROW
EXECUTE FUNCTION "record_task_completion_history"();