/*
# Add admin-only scan_log summary function

1. New Functions
- `public.scan_log_summary()` — returns one row per distinct barcode with:
  - `barcode` (text)
  - `product_name` (text) — latest known product name for that barcode
  - `found` (boolean) — whether the barcode has ever matched a product
  - `scan_count` (bigint) — how many times it was scanned
  - `last_scanned_at` (timestamptz) — most recent scan time

2. Security
- SECURITY DEFINER so it can aggregate across all users' scan rows (RLS would
  otherwise limit a normal query to the caller's own rows).
- Admin-only: raises an error unless the caller has the 'admin' role in
  `user_roles` (checked via the existing `has_role` SECURITY DEFINER function).
- EXECUTE revoked from PUBLIC and anon, granted to authenticated; non-admin
  authenticated callers are still blocked by the role check inside.

3. Notes
- Used by the admin "Scanned Barcodes" page. No data is modified.
*/

CREATE OR REPLACE FUNCTION public.scan_log_summary()
RETURNS TABLE (
  barcode text,
  product_name text,
  found boolean,
  scan_count bigint,
  last_scanned_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Admins only';
  END IF;

  RETURN QUERY
  SELECT
    s.barcode,
    MAX(s.product_name) AS product_name,
    BOOL_OR(s.found) AS found,
    COUNT(*)::bigint AS scan_count,
    MAX(s.created_at) AS last_scanned_at
  FROM scan_log s
  GROUP BY s.barcode
  ORDER BY COUNT(*) DESC, MAX(s.created_at) DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.scan_log_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.scan_log_summary() TO authenticated;
