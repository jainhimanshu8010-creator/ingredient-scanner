# Project memory

## Product intent & audience

- App: login, barcode scanning, diet plans, guided wellness chat, and agent chat; in testing phase.
- Subscription: free-by-default users; premium ("VIP") via demo payments only. Free users see locks routing to pricing; premium gets Diet Plans and Agent Chat.
- Agent Chat is now a guided, rule-based wellness chat (no external AI API); VIP-only, admins always allowed. The former standalone Wellness tab was removed from navigation; its data, `exercise_library` table, and admin exercise manager (now inside the Admin tab) remain.

## Brand personality & voice

- VIP framing: crown icon, "VIP MEMBER" banner, "Upgrade to VIP" labels.
- Chat never uses "cure"/"guaranteed"; plans end with "Stop if you feel pain or dizziness. If it does not improve in 1 to 2 weeks, see a doctor."
- Demo payments transparently labelled "TEST MODE — no real money will be charged".

## Visual design & UX direction

- Overall design, login, scanner, subscription UI, and admin access intentionally untouched.
- All wellness flow happens inside the chat window as bot bubbles with tap buttons; user can also type (text box disabled until consent).
- Flow: disclaimer → 18+ question → agreement → one-question-at-a-time with tap options plus "Other" free text.
- Send failures show "Could not send, tap to retry"; typing indicator (bouncing dots) before each bot reply; realtime listening for incoming agent replies.
- Emergency states use tap-to-call buttons (112; Tele-MANAS 14416 for self-harm).
- Exercise cards in chat: why it suits, duration, numbered steps, precautions, embedded video or "Video coming soon" (never invent links).
- Stack: Vite + React, Tailwind, lucide-react icons; subscription hook/context drives instant premium UI updates.

## Decisions, constraints & rationale

- No real payment gateway (Razorpay banned); payment logic isolated for future gateway swap.
- `subscriptions` table; premium = current_period_end in future; RLS read-only own row, writes via server `demo-subscribe` gated by `app_settings.demo_mode` (currently ON).
- Premium enforcement is server/DB-level, not just hidden UI.
- Agents verified only by admin via `set_agent_verified()` / `user_roles`; no self-assignment.
- Agent chat root cause (fixed): it had no bot logic and silently waited for a human agent; messages saved fine (auth/RLS were not blocking), no realtime listener, and errors were swallowed in console. A missing read policy also prevented seeing agent replies — fixed.
- Guided chat engine:
  - Consent saved with date/time per user; not asked again; "No" politely ends with "Start again".
  - Follow-ups adapt to chosen problem (back pain, neck/shoulder, stress/anxiety, poor sleep, digestion, low energy, other); skips already-answered items; collects conditions, pregnancy/surgery/medicines, yoga experience, time, practice location.
  - Safety-stop rule engine after every answer: red-flag free-text → stop + 112; self-harm → Tele-MANAS 14416 + 112; pregnancy, recent surgery, severity 8+, or unclear problem → refer to doctor/verified agent, no routine.
  - Recommendations DB-driven: only `approved` `exercise_library` entries, 1 meditation/breathing + 3–5 aasans, excluding condition conflicts; seeded entries have no video links.
  - Follow-up buttons: "Suggest something else", "Start a new problem", "Save this plan"; "Talk to a verified agent" button triggers existing human agent chat.
  - Agents/admins can read conversations to reply; user sees agent replies via realtime.
- Privacy: users read only own chat/answers; "Share this assessment with my agent" opt-in tick retained; "Delete my health data" button retained.

## Open questions & assumptions

- First admin must be bootstrapped manually by inserting an `admin` row into `user_roles` (no admin UI for role assignment).
- Migration path/timeline for real payments vs. existing demo subscribers (is_demo = true) decided in principle but undefined.
- Assumed Supabase backend (auth, RLS, edge functions, SQL editor) — confirm if platform changes.
- Guided chat needs end-to-end testing as VIP (full flow) and free user (lock); video links pending admin input.