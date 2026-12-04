# Project memory

## Product intent & audience

- App: login, barcode scanning, diet plans, verified-agent chat, and a "Wellness Assistant" guided chatbot (VIP-only); in testing phase.
- Subscription system: free-by-default users; premium ("VIP") via demo payments only. Free users see locks routing to pricing; premium gets Diet Plans, Agent Chat, and Wellness Assistant.
- Wellness Assistant: rule-based, guided, one-question-at-a-time assessment → exercise recommendations; no external AI API by design.

## Brand personality & voice

- VIP framing: crown icon, "VIP MEMBER" banner, "Welcome to VIP", "Upgrade to VIP" labels.
- Assistant language must never use "cure"/"guaranteed"; each recommendation ends with "Stop if you feel pain or dizziness."
- Demo payments transparently labelled "TEST MODE — no real money will be charged".

## Visual design & UX direction

- Existing design intentionally untouched (preserve current look and login/scanner flows).
- Assistant is a new VIP tab; free users see the lock like other premium features.
- Flow: consent disclaimer + 18+ confirmation before questions; tap options plus "Other" text box per question.
- Emergency states use tap-to-call buttons (112; Tele-MANAS 14416 for self-harm).
- Exercise cards: level, duration, step-by-step, precautions, in-app video player or "Video coming soon" if empty.
- Stack: Vite + React, Tailwind, lucide-react icons; subscription hook/context drives instant premium UI updates.

## Decisions, constraints & rationale

- No real payment gateway (Razorpay banned); payment logic isolated for future gateway swap.
- `subscriptions` table; premium = current_period_end in future; RLS read-only own row, writes via server `demo-subscribe` gated by `app_settings.demo_mode` (currently ON).
- Premium enforcement is server/DB-level (diet plan data, chat messages, wellness content unreadable for free users), not just hidden UI.
- Agents verified only by admin via `set_agent_verified()` / `user_roles`; no self-assignment.
- Wellness Assistant specifics:
  - `exercise_library` table: name, suited problems, AVOID conditions, level, duration, instructions, precautions, video_url, approved flag. Seeded with 10 well-known aasans/breathing exercises, no video links (never invent links).
  - Safety-stop rule engine: red-flag free-text (chest pain, breathlessness, fainting, weakness/numbness, severe pain, bladder/bowel loss, high fever, major injury) → stop, no exercise, show 112. Self-harm → Tele-MANAS 14416 + 112. Pregnancy, recent surgery, severity 8+, or unclear "Other" → refer to doctor/verified agent instead of routine.
  - Recommendation filtering DB-driven: only `approved` entries, exclude any conflicting with user conditions.
  - Admin-only exercise CRUD/approval, enforced by DB rules, via new Admin tab.
  - Privacy: users read only own answers; agent sees an assessment only if user ticks "Share this assessment with my agent"; "Delete my health data" button erases everything.

## Open questions & assumptions

- First admin must be bootstrapped manually by inserting an `admin` row into `user_roles` (no admin UI for role assignment).
- Migration path/timeline for real payments vs. existing demo subscribers (is_demo = true) is decided in principle but undefined.
- Assumed Supabase backend (auth, RLS, edge functions, SQL editor) — confirm if platform changes.
- Wellness Assistant needs end-to-end testing as free user (lock) and VIP (full flow); video links pending admin input.