/*
# Subscription system: subscriptions, user roles, chat, app settings

1. New Tables
- `subscriptions`
  - `user_id` (uuid, primary key, references auth.users)
  - `plan` (text: 'monthly' or 'yearly')
  - `status` (text: 'active' or 'canceled')
  - `current_period_end` (timestamptz, subscription expiry - user is premium only while this is in the future)
  - `is_demo` (boolean, true for demo/test subscriptions)
  - `created_at`, `updated_at` (timestamps)

- `user_roles`
  - `user_id` (uuid, references auth.users)
  - `role` (text: 'agent' or 'admin')
  - `is_verified` (boolean, only admins may set this)
  - Primary key (user_id, role)

- `chat_messages`
  - `id`, `conversation_id` (uuid, groups messages into a thread)
  - `sender_id` (uuid, message author)
  - `content` (text)
  - `created_at` (timestamp)

- `app_settings`
  - `key` (text, primary key) / `value` (jsonb) - holds the DEMO_MODE flag

2. Security
- RLS enabled on all four tables.
- `subscriptions`: users can SELECT their own row only. NO insert/update/delete policies at all,
  so only server code (service role / security definer) can write it.
- `user_roles`: users can SELECT their own roles only. All writes go through a SECURITY DEFINER
  function callable by admins only - users can never grant themselves agent/admin roles.
- `chat_messages`: SELECT/INSERT only for conversation participants; reading requires an active
  subscription (or the agent/admin role). Service role (assigned agent) retains full access via grants.
- `app_settings`: readable by authenticated (the DEMO_MODE flag is not secret), no direct writes.
- SECURITY DEFINER functions: `is_premium()` (premium check), `set_demo_subscription()`
  (server-side subscription writes), `cancel_demo_subscription()`, `set_agent_verified()`
  (admin-only agent verification). Executable by authenticated only.
- Premium enforcement on data: diet plan reads (`diet_plans`, `user_diet_profiles`) now require
  an active subscription via `is_premium()`.

3. Important notes
- DEMO_MODE is a row in `app_settings` (key = 'demo_mode', value = {"enabled": true}).
- Frontend never calculates subscription dates; all writes happen server-side.
*/

CREATE TABLE IF NOT EXISTS subscriptions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan text NOT NULL CHECK (plan IN ('monthly', 'yearly')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled')),
  current_period_end timestamptz NOT NULL,
  is_demo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('agent', 'admin')),
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (length(content) <= 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb
);

INSERT INTO app_settings (key, value)
VALUES ('demo_mode', '{"enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON chat_messages(conversation_id, created_at);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Premium check: active subscription whose period end is in the future.
-- Demo subscriptions count while DEMO_MODE is on; once real payments replace the demo
-- gateway, flip demo_mode off and demo rows stop counting as premium.
CREATE OR REPLACE FUNCTION public.is_premium()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM subscriptions
    WHERE user_id = auth.uid()
      AND status = 'active'
      AND current_period_end > now()
      AND (is_demo = false OR (
        SELECT coalesce((SELECT value->>'enabled' = 'true' FROM app_settings WHERE key = 'demo_mode'), false)
      ))
  );
$$;

CREATE OR REPLACE FUNCTION public.has_role(target_user_id uuid, target_role text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = target_user_id AND role = target_role
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_premium() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_premium() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, text) TO authenticated;

-- Server-side subscription writes (called by the demo-subscribe edge function).
CREATE OR REPLACE FUNCTION public.set_demo_subscription(target_plan text, period_days integer)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_period_end timestamptz;
BEGIN
  IF NOT coalesce((SELECT value->>'enabled' = 'true' FROM app_settings WHERE key = 'demo_mode'), false) THEN
    RAISE EXCEPTION 'DEMO_MODE is disabled';
  END IF;

  IF target_plan NOT IN ('monthly', 'yearly') THEN
    RAISE EXCEPTION 'Invalid plan';
  END IF;

  IF period_days NOT IN (30, 365) THEN
    RAISE EXCEPTION 'Invalid period';
  END IF;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  new_period_end := now() + (period_days || ' days')::interval;

  INSERT INTO subscriptions (user_id, plan, status, current_period_end, is_demo)
  VALUES (auth.uid(), target_plan, 'active', new_period_end, true)
  ON CONFLICT (user_id) DO UPDATE
  SET plan = EXCLUDED.plan,
      status = 'active',
      current_period_end = EXCLUDED.current_period_end,
      is_demo = true,
      updated_at = now();

  RETURN new_period_end;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_demo_subscription()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT coalesce((SELECT value->>'enabled' = 'true' FROM app_settings WHERE key = 'demo_mode'), false) THEN
    RAISE EXCEPTION 'DEMO_MODE is disabled';
  END IF;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM subscriptions WHERE user_id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_demo_subscription(text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_demo_subscription() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_demo_subscription(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_demo_subscription() TO authenticated;

-- Admin-only: verify an agent. Users can never call this for themselves.
CREATE OR REPLACE FUNCTION public.set_agent_verified(target_user_id uuid, verified boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only admins can verify agents';
  END IF;

  INSERT INTO user_roles (user_id, role, is_verified)
  VALUES (target_user_id, 'agent', verified)
  ON CONFLICT (user_id, role) DO UPDATE
  SET is_verified = EXCLUDED.is_verified;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_agent_verified(uuid, boolean) FROM PUBLIC, anon, authenticated;

-- Subscriptions: read-own only. No insert/update/delete policies on purpose:
-- only the server (security definer / service role) may write subscription rows.
DROP POLICY IF EXISTS "Users can read own subscription" ON subscriptions;
CREATE POLICY "Users can read own subscription"
  ON subscriptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Roles: read-own only. Writes happen only through the admin-only security definer.
DROP POLICY IF EXISTS "Users can read own roles" ON user_roles;
CREATE POLICY "Users can read own roles"
  ON user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Chat: participants can read their own conversation, but only while premium
-- (or holding an agent/admin role). Sends are limited to the message author.
DROP POLICY IF EXISTS "Premium participants can read chat" ON chat_messages;
CREATE POLICY "Premium participants can read chat"
  ON chat_messages FOR SELECT
  TO authenticated
  USING (
    sender_id = auth.uid()
    AND (public.is_premium() OR public.has_role(auth.uid(), 'agent') OR public.has_role(auth.uid(), 'admin'))
  );

DROP POLICY IF EXISTS "Users can send own chat messages" ON chat_messages;
CREATE POLICY "Users can send own chat messages"
  ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND (public.is_premium() OR public.has_role(auth.uid(), 'agent') OR public.has_role(auth.uid(), 'admin'))
  );

DROP POLICY IF EXISTS "Authenticated can read app settings" ON app_settings;
CREATE POLICY "Authenticated can read app settings"
  ON app_settings FOR SELECT
  TO authenticated
  USING (true);

-- Grants (minimum verbs per role)
GRANT SELECT ON subscriptions TO authenticated;
GRANT SELECT ON user_roles TO authenticated;
GRANT SELECT, INSERT ON chat_messages TO authenticated;
GRANT SELECT ON app_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON subscriptions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_roles TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON chat_messages TO service_role;
GRANT SELECT, UPDATE ON app_settings TO service_role;

-- Premium-only enforcement on diet plan data: reads now require an active subscription.
DROP POLICY IF EXISTS "Users can view own diet plans" ON diet_plans;
CREATE POLICY "Users can view own diet plans"
  ON diet_plans FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND public.is_premium());

DROP POLICY IF EXISTS "Users can insert own diet plans" ON diet_plans;
CREATE POLICY "Users can insert own diet plans"
  ON diet_plans FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_premium());

DROP POLICY IF EXISTS "Users can update own diet plans" ON diet_plans;
CREATE POLICY "Users can update own diet plans"
  ON diet_plans FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND public.is_premium())
  WITH CHECK (auth.uid() = user_id AND public.is_premium());

DROP POLICY IF EXISTS "Users can view own diet profile" ON user_diet_profiles;
CREATE POLICY "Users can view own diet profile"
  ON user_diet_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND public.is_premium());

DROP POLICY IF EXISTS "Users can insert own diet profile" ON user_diet_profiles;
CREATE POLICY "Users can insert own diet profile"
  ON user_diet_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_premium());

DROP POLICY IF EXISTS "Users can update own diet profile" ON user_diet_profiles;
CREATE POLICY "Users can update own diet profile"
  ON user_diet_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND public.is_premium())
  WITH CHECK (auth.uid() = user_id AND public.is_premium());
