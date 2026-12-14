-- Normalize legacy anatomical and Wger muscle group rows to the 8 canonical slugs.
DO $migration$
BEGIN
	-- Ensure all 8 canonical muscle groups exist with name = normalized_name.
	INSERT INTO "muscle_groups" ("name", "normalized_name")
	VALUES
		('chest', 'chest'),
		('back', 'back'),
		('shoulders', 'shoulders'),
		('core', 'core'),
		('biceps', 'biceps'),
		('triceps', 'triceps'),
		('glutes', 'glutes'),
		('legs', 'legs')
	ON CONFLICT ("normalized_name") DO UPDATE
		SET "name" = EXCLUDED."name";

	-- Remap exercise links from known legacy anatomical and Wger muscle/category names
	-- to their canonical muscle group rows.
	WITH legacy_map("legacy_name", "canonical_name") AS (
		VALUES
			('upper chest', 'chest'),
			('pectoralis major', 'chest'),
			('lats', 'back'),
			('upper back', 'back'),
			('lower back', 'back'),
			('trapezius', 'back'),
			('latissimus dorsi', 'back'),
			('deltoids', 'shoulders'),
			('anterior deltoid', 'shoulders'),
			('abdominals', 'core'),
			('abs', 'core'),
			('rectus abdominis', 'core'),
			('obliquus externus abdominis', 'core'),
			('biceps brachii', 'biceps'),
			('brachialis', 'biceps'),
			('triceps brachii', 'triceps'),
			('gluteus maximus', 'glutes'),
			('quadriceps', 'legs'),
			('quadriceps femoris', 'legs'),
			('quads', 'legs'),
			('hamstrings', 'legs'),
			('biceps femoris', 'legs'),
			('calves', 'legs'),
			('gastrocnemius', 'legs'),
			('soleus', 'legs')
	)
	INSERT INTO "exercise_muscle_groups" ("exercise_id", "muscle_group_id")
	SELECT DISTINCT emg."exercise_id", canonical."id"
	FROM "exercise_muscle_groups" emg
	JOIN "muscle_groups" legacy ON legacy."id" = emg."muscle_group_id"
	JOIN legacy_map lm ON lm."legacy_name" = legacy."normalized_name"
	JOIN "muscle_groups" canonical ON canonical."normalized_name" = lm."canonical_name"
	ON CONFLICT DO NOTHING;

	-- Remove all non-canonical muscle groups (cascades exercise_muscle_groups links for
	-- remapped legacy rows as well as ambiguous/unmapped Wger rows like arms or cardio).
	DELETE FROM "muscle_groups"
	WHERE "normalized_name" NOT IN (
		'chest',
		'back',
		'shoulders',
		'core',
		'biceps',
		'triceps',
		'glutes',
		'legs'
	);

	-- Enforce the canonical invariant at the database level.
	IF NOT EXISTS (
		SELECT 1
		FROM pg_constraint
		WHERE conname = 'muscle_groups_canonical_slug_check'
	) THEN
		ALTER TABLE "muscle_groups"
			ADD CONSTRAINT "muscle_groups_canonical_slug_check"
			CHECK (
				"normalized_name" IN (
					'chest',
					'back',
					'shoulders',
					'core',
					'biceps',
					'triceps',
					'glutes',
					'legs'
				)
				AND "name" = "normalized_name"
			);
	END IF;
END
$migration$;
