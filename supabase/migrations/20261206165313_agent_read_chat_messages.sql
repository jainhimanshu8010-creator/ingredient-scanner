/*
# Agent access to chat messages

1. Modified policies (no schema changes)
- `chat_messages`: agents and admins can now READ all messages (they need the
  conversation history to answer users). Regular users still read only their own
  messages and still need premium (or the agent/admin role) to read or send.
  Inserts remain limited to each user's own messages.

2. Security
- No new grants; policies only.
*/

DROP POLICY IF EXISTS "Premium participants can read chat" ON chat_messages;
CREATE POLICY "Premium participants can read chat"
  ON chat_messages FOR SELECT
  TO authenticated
  USING (
    sender_id = auth.uid()
    OR public.has_role(auth.uid(), 'agent')
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Users can send own chat messages" ON chat_messages;
CREATE POLICY "Users can send own chat messages"
  ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND (public.is_premium() OR public.has_role(auth.uid(), 'agent') OR public.has_role(auth.uid(), 'admin'))
  );
