-- Keep the migration DDL in one statement for the PostgreSQL extended query protocol.
DO $migration$
BEGIN
-- CreateTable
CREATE TABLE "presets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "presets_icon_check" CHECK ("icon" IS NULL OR "icon" IN ('chest', 'back', 'shoulders', 'core', 'biceps', 'triceps', 'glutes', 'legs'))
);

-- CreateTable
CREATE TABLE "preset_exercises" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "preset_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "set_count" INTEGER NOT NULL,

    CONSTRAINT "preset_exercises_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "preset_exercises_set_count_check" CHECK ("set_count" >= 1)
);

-- CreateIndex
CREATE INDEX "presets_user_id_created_at_index" ON "presets"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "preset_exercises_preset_id_position_unique" ON "preset_exercises"("preset_id", "position");

-- CreateIndex
CREATE INDEX "preset_exercises_exercise_id_index" ON "preset_exercises"("exercise_id");

-- AddForeignKey
ALTER TABLE "presets" ADD CONSTRAINT "presets_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "preset_exercises" ADD CONSTRAINT "preset_exercises_preset_id_presets_id_fk" FOREIGN KEY ("preset_id") REFERENCES "presets"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "preset_exercises" ADD CONSTRAINT "preset_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

END
$migration$;
