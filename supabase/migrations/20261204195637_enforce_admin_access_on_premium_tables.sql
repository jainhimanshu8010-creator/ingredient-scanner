/*
# Admin access to premium features

1. Modified tables (policies only, no schema changes)
- `diet_plans` and `user_diet_profiles`: SELECT/INSERT/UPDATE policies now also allow
  users holding the 'admin' role in `user_roles`. Admins get full premium access
  without a subscription; the admin role can only be granted via the admin-only
  SECURITY DEFINER function / direct service-role write, never by users themselves.
- `chat_messages` already allows admins to read and send; unchanged.

2. Security
- No new grants. The `user_roles` table remains read-only to users (SELECT own rows only),
  so a user cannot make themselves an admin.
*/

DROP POLICY IF EXISTS "Users can view own diet plans" ON diet_plans;
CREATE POLICY "Users can view own diet plans"
  ON diet_plans FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')));

DROP POLICY IF EXISTS "Users can insert own diet plans" ON diet_plans;
CREATE POLICY "Users can insert own diet plans"
  ON diet_plans FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')));

DROP POLICY IF EXISTS "Users can update own diet plans" ON diet_plans;
CREATE POLICY "Users can update own diet plans"
  ON diet_plans FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')))
  WITH CHECK (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')));

DROP POLICY IF EXISTS "Users can view own diet profile" ON user_diet_profiles;
CREATE POLICY "Users can view own diet profile"
  ON user_diet_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')));

DROP POLICY IF EXISTS "Users can insert own diet profile" ON user_diet_profiles;
CREATE POLICY "Users can insert own diet profile"
  ON user_diet_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')));

DROP POLICY IF EXISTS "Users can update own diet profile" ON user_diet_profiles;
CREATE POLICY "Users can update own diet profile"
  ON user_diet_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')))
  WITH CHECK (auth.uid() = user_id AND (public.is_premium() OR public.has_role(auth.uid(), 'admin')));
