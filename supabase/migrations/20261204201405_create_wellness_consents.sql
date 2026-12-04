/*
# Wellness consent records

1. New Tables
- `wellness_consents`
  - `user_id` (uuid, primary key, references auth.users) - one row per user
  - `consent_at` (timestamptz, when the user agreed to the disclaimer and 18+ check)
  - `is_adult` (boolean) and `agreed` (boolean) for the recorded choices

2. Security
- RLS enabled. Users can read, insert, update and delete only their own row.
- Deleting health data ("Delete my health data") removes this row too, so consent
  is asked again on the next visit.
*/

CREATE TABLE IF NOT EXISTS wellness_consents (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_at timestamptz NOT NULL DEFAULT now(),
  is_adult boolean NOT NULL DEFAULT false,
  agreed boolean NOT NULL DEFAULT false
);

ALTER TABLE wellness_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own consent" ON wellness_consents;
CREATE POLICY "Users manage own consent"
  ON wellness_consents FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own consent" ON wellness_consents;
CREATE POLICY "Users insert own consent"
  ON wellness_consents FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own consent" ON wellness_consents;
CREATE POLICY "Users update own consent"
  ON wellness_consents FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own consent" ON wellness_consents;
CREATE POLICY "Users delete own consent"
  ON wellness_consents FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON wellness_consents TO authenticated;
