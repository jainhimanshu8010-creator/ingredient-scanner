/*
# Users can read agent replies in their own conversation

1. Modified policies (no schema changes)
- `chat_messages`: users can now also read messages sent by agents/admins inside a
  conversation the user themselves participates in (matched by conversation_id).
  Previously users could only read their own sent messages, so a human agent's
  reply would never appear for them. Agents and admins keep full read access;
  premium (or agent/admin role) is still required to SEND.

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
    OR EXISTS (
      SELECT 1 FROM chat_messages own
      WHERE own.conversation_id = chat_messages.conversation_id
        AND own.sender_id = auth.uid()
    )
  );
