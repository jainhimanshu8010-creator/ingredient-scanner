# Project memory

## Product intent & audience

- App: login, barcode scanning, diet plans, guided wellness chat, and agent chat; in testing phase.
- Subscription: free-by-default users; premium ("VIP") via demo payments only. Free users see locks routing to pricing; premium gets Diet Plans and Agent Chat.
- Agent Chat is a guided, rule-based wellness chat (no external AI API); VIP-only, admins always allowed. Standalone Wellness tab removed; its data, `exercise_library` table, and admin exercise manager (in Admin tab) remain.
- Public landing page at "/" (no login required): hero ("Scan a barcode. Understand your health."), 2-line app description, features (Barcode Scanner, Diet Plans, guided Wellness Chat with exercise/meditation videos, Verified Agent Support), 3 how-it-works steps, FAQ incl. "does not replace a doctor" line, footer with public Privacy Policy, Terms, Disclaimer, Contact Us pages (real content, no login).
- "Login / Sign up" buttons open the existing login page; `/login` is also an SPA route. Logged-in users opening "/" go straight to the app.

## Brand personality & voice

- VIP framing: crown icon, "VIP MEMBER" banner, "Upgrade to VIP" labels.
- Chat never uses "cure"/"guaranteed"; plans end with "Stop if you feel pain or dizziness. If it does not improve in 1 to 2 weeks, see a doctor."
- Demo payments transparently labelled "TEST MODE — no real money will be charged".
- Landing page matches the app's dark green look.

## Visual design & UX direction

- Overall app design, login, scanner, subscription UI, and admin access intentionally untouched by landing page work.
- All wellness flow happens inside the chat window as bot bubbles with tap buttons; user can also type (text box disabled until consent).
- Flow: disclaimer → 18+ question → agreement → one-question-at-a-time with tap options plus "Other" free text.
- Send failures show "Could not send, tap to retry"; typing indicator (bouncing dots); realtime listening for agent replies.
- Emergency states use tap-to-call buttons (112; Tele-MANAS 14416 for self-harm).
- Exercise cards in chat: why it suits, duration, numbered steps, precautions, embedded video or "Video coming soon" (never invent links).
- Stack: Vite + React, Tailwind, lucide-react icons; subscription hook/context drives instant premium UI updates.
- Landing page: mobile responsive, SEO shell in index.html — title "Scan To Decode - Barcode Scanner for Product Ingredients and Wellness", meta description, OG + Twitter tags, barcode-style favicon.

## Decisions, constraints & rationale

- No real payment gateway (Razorpay banned); payment logic isolated for future gateway swap.
- `subscriptions` table; premium = current_period_end in future; RLS read-only own row, writes via server `demo-subscribe` gated by `app_settings.demo_mode` (ON).
- Premium enforcement is server/DB-level, not just hidden UI.
- Agents verified only by admin via `set_agent_verified()` / `user_roles`; no self-assignment.
- Guided chat engine:
  - Consent saved per user with date/time; not asked again; "No" politely ends with "Start again".
  - Follow-ups adapt to chosen problem (back pain, neck/shoulder, stress/anxiety, poor sleep, digestion, low energy, other); safety-stop rule engine after every answer: red-flag free-text → stop + 112; self-harm → Tele-MANAS + 112; pregnancy, recent surgery, severity 8+, or unclear → refer to doctor/verified agent, no routine.
  - Recommendations DB-driven: only `approved` `exercise_library` entries, 1 meditation/breathing + 3–5 aasans, excluding condition conflicts; seeded entries have no video links.
  - Follow-up buttons: "Suggest something else", "Start a new problem", "Save this plan"; "Talk to a verified agent" triggers human agent chat.
- Privacy: users read only own chat/answers; "Share this assessment with my agent" opt-in retained; "Delete my health data" button retained.
- SEO: `robots.txt` and `sitemap.xml` list only public pages (home + 4 legal pages); no private app pages listed.
- Published domain is `https://barcode-ingredient-q-5mxi.bolt.host` — baked into sitemap.xml (absolute URLs), robots.txt (Sitemap line), and canonical/OG tags in index.html. Nothing else changed.

## Open questions & assumptions

- Domain now baked in; remaining SEO verification: confirm sitemap is crawlable and pages index correctly at the live URL.
- First admin must be bootstrapped manually by inserting an `admin` row into `user_roles` (no admin UI for role assignment).
- Migration path/timeline for real payments vs. existing demo subscribers (is_demo = true) decided in principle but undefined.
- Assumed Supabase backend (auth, RLS, edge functions, SQL editor) — confirm if platform changes.
- Guided chat needs end-to-end testing as VIP (full flow) and free user (lock); video links pending admin input.
- Landing page needs verification: logged-out visitor sees it, logged-in user skips to app, legal pages render correctly.