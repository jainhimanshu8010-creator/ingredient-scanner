/*
# Create scan_log table (records every barcode scan)

1. New Tables
- `scan_log`
  - `id` (uuid, primary key, auto-generated)
  - `user_id` (uuid, not null, references auth.users, defaults to the authenticated user)
  - `barcode` (text, not null) — the scanned barcode string
  - `product_name` (text, nullable) — product name when the barcode matched a product in our database, null otherwise
  - `found` (boolean, not null) — true when the barcode matched a product, false when not found
  - `created_at` (timestamptz, default now()) — date and time of the scan
  - One row per scan event. Nothing else about the user is stored (no IP, device, or profile data).

2. Security
- Enable RLS on `scan_log`.
- Grant SELECT + INSERT to `authenticated` only (scanning requires sign-in; no anon access).
- Policies:
  - SELECT: a user can read only their own scan rows; admins (via `has_role`) can read all rows.
  - INSERT: a user can only insert rows for themselves (owner column defaults to `auth.uid()`).
  - No UPDATE or DELETE policies: scan history is append-only.
- `has_role` is the existing SECURITY DEFINER function used by other premium/admin policies.
- Indexes on `barcode` and `user_id` for the admin summary and per-user reads.

3. Notes
- Writes happen from the app when a scan completes, for both found and not-found barcodes.
- The admin "Scanned Barcodes" list aggregates these rows (count and last scanned per barcode).
*/

CREATE TABLE IF NOT EXISTS public.scan_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  barcode text NOT NULL,
  product_name text,
  found boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.scan_log ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_scan_log_barcode ON public.scan_log (barcode);
CREATE INDEX IF NOT EXISTS idx_scan_log_user_id ON public.scan_log (user_id);

GRANT SELECT, INSERT ON public.scan_log TO authenticated;

DROP POLICY IF EXISTS "Users read own scans, admins read all" ON public.scan_log;
CREATE POLICY "Users read own scans, admins read all"
ON public.scan_log FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin')
);

DROP POLICY IF EXISTS "Users insert own scans" ON public.scan_log;
CREATE POLICY "Users insert own scans"
ON public.scan_log FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);
