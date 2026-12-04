ALTER TABLE "program_pods" DROP CONSTRAINT "program_pods_mentor_id_fkey";

ALTER TABLE "program_pods" ALTER COLUMN "mentor_id" DROP NOT NULL;

ALTER TABLE "program_pods"
ADD CONSTRAINT "program_pods_mentor_id_fkey"
FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "program_pod_students" ADD COLUMN "previous_mentor_id" UUID;

ALTER TABLE "program_pod_students"
ADD CONSTRAINT "program_pod_students_previous_mentor_id_fkey"
FOREIGN KEY ("previous_mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "program_pod_students_previous_mentor_id_idx" ON "program_pod_students"("previous_mentor_id");
