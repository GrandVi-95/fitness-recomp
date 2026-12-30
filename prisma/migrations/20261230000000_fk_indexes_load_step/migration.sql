-- Indexes on foreign-key columns used by joins / cascades (Postgres does not
-- index FK columns automatically).

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NutritionFoodItem_logId_idx" ON "NutritionFoodItem"("logId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WorkoutExercise_workoutId_idx" ON "WorkoutExercise"("workoutId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Workout_planId_idx" ON "Workout"("planId");

-- Per-exercise weight step (nullable — no backfill needed)
-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN IF NOT EXISTS "loadStepKg" DOUBLE PRECISION;
