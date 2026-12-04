# Project memory

## Product intent & audience

- App includes login, barcode scanning, diet plans, and agent chat; currently in testing phase.
- New subscription/membership system: free-by-default users; premium ("VIP") via demo payments only.
- Feature split: premium users get Diet Plans and Chat with Verified Agent; free users see locks that route to pricing.

## Brand personality & voice

- VIP framing: crown icon, "VIP MEMBER" banner, "Welcome to VIP", "Upgrade to VIP" labels.
- Demo payments must be transparently labelled "TEST MODE — no real money will be charged".

## Visual design & UX direction

- Existing design intentionally untouched (user directive to preserve current look and login/scanner flows).
- Free users: minimal profile card (name, "Free Member", upgrade button); premium users: VIP banner with crown, "Status: Premium", "Access: Full".
- Lock icon on premium features; clicking opens pricing page.
- Payment popup: shows plan + price, Simulate Success / Simulate Failure / Close buttons; no card/UPI/KYC inputs.
- Pricing: Monthly Rs 199, Yearly Rs 1999, with benefits list and Subscribe button.
- Profile includes a "Cancel Test Subscription" button for instant downgrade.
- Stack: Vite + React, Tailwind, lucide-react icons; premium UI reacts instantly to subscription state changes via a subscription hook/context.

## Decisions, constraints & rationale

- No real payment gateway (Razorpay explicitly banned); payment logic isolated in a separate module so a real gateway can swap in without touching premium logic.
- `subscriptions` table (user_id, plan, status, current_period_end, is_demo); premium = current_period_end in the future. RLS: users read-only on own row; writes only via server functions.
- Server function `demo-subscribe` computes dates (30/365 days) server-side, gated by `DEMO_MODE` setting (`app_settings.demo_mode`, currently ON). When DEMO_MODE is off, demo subscriptions no longer count as premium.
- Premium enforcement is server/DB-level (diet plan data and chat messages unreadable for free users), not just hidden UI.
- Agents verified only by admin via `set_agent_verified()` / `user_roles` table; users cannot self-assign agent/admin roles.
- No Razorpay code was found in the codebase; nothing needed removal.
- Login and barcode-scan features left untouched.

## Open questions & assumptions

- First admin must be bootstrapped manually by inserting an `admin` row into `user_roles` (no admin UI yet).
- How real payments will eventually treat existing demo subscribers (is_demo = true) is decided but the migration path/timeline is undefined.
- Assumed Supabase as backend (auth, RLS, edge functions, SQL editor for settings) — confirm if platform changes.