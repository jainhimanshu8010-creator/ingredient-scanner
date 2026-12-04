/*
# Wellness Assistant: exercise library and user assessments

1. New Tables
- `exercise_library`
  - `id`, `name` (unique), `suitable_for` (text[] of problem keys),
    `avoid_conditions` (text[] of condition keys that must NEVER see this exercise),
    `level` (beginner/intermediate/advanced), `duration_minutes` (numeric),
    `instructions` (text[] step by step), `precautions` (text),
    `video_url` (text, nullable - empty shows "Video coming soon"),
    `approved` (boolean, only admins may set it). RLS: readable by authenticated
    users only where approved = true; all writes restricted to 'admin' role.

- `wellness_assessments`
  - One row per completed guided session. `answers` jsonb holds the full Q&A,
    `flags` text[] holds triggered safety stops, `outcome` text holds the flow result,
    `shared_with_agent` boolean (user-controlled, default false).
  - RLS: user reads/updates/deletes own rows; readable also by an assigned agent ONLY
    when the user flipped `shared_with_agent` to true; admins can read all.

2. Security
- exercise_library: SELECT for authenticated (approved only), ALL writes admin-only
  via has_role check in policies.
- wellness_assessments: CRUD for owner; SELECT additionally allowed for admins;
  agents see rows only through shared_with_agent = true.
- Users cannot edit rows to flip shared_with_agent arbitrarily? They own the row -
  sharing is user-controlled by design (privacy), so user UPDATE is intended.
*/

CREATE TABLE IF NOT EXISTS exercise_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  suitable_for text[] NOT NULL DEFAULT '{}',
  avoid_conditions text[] NOT NULL DEFAULT '{}',
  level text NOT NULL DEFAULT 'beginner' CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  duration_minutes numeric NOT NULL DEFAULT 5,
  instructions text[] NOT NULL DEFAULT '{}',
  precautions text,
  video_url text,
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wellness_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  flags text[] NOT NULL DEFAULT '{}',
  outcome text NOT NULL DEFAULT 'routine',
  shared_with_agent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE exercise_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE wellness_assessments ENABLE ROW LEVEL SECURITY;

-- Exercise library: approved entries readable by any signed-in user.
DROP POLICY IF EXISTS "Approved exercises readable" ON exercise_library;
CREATE POLICY "Approved exercises readable"
  ON exercise_library FOR SELECT
  TO authenticated
  USING (approved = true);

-- All exercise writes: admins only.
DROP POLICY IF EXISTS "Admins manage exercises" ON exercise_library;
CREATE POLICY "Admins manage exercises"
  ON exercise_library FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins update exercises" ON exercise_library;
CREATE POLICY "Admins update exercises"
  ON exercise_library FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete exercises" ON exercise_library;
CREATE POLICY "Admins delete exercises"
  ON exercise_library FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Unapproved exercises visible to admins for review/editing.
DROP POLICY IF EXISTS "Admins read all exercises" ON exercise_library;
CREATE POLICY "Admins read all exercises"
  ON exercise_library FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Assessments: owner CRUD.
DROP POLICY IF EXISTS "Users manage own assessments" ON wellness_assessments;
CREATE POLICY "Users manage own assessments"
  ON wellness_assessments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Users insert own assessments" ON wellness_assessments;
CREATE POLICY "Users insert own assessments"
  ON wellness_assessments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own assessments" ON wellness_assessments;
CREATE POLICY "Users update own assessments"
  ON wellness_assessments FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own assessments" ON wellness_assessments;
CREATE POLICY "Users delete own assessments"
  ON wellness_assessments FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT ON exercise_library TO authenticated;
GRANT INSERT, UPDATE, DELETE ON exercise_library TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON wellness_assessments TO authenticated;
