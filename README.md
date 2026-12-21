# Profit Pulse Trader

## Current platform
- Responsive public website with dark premium theme.
- Supabase authentication and member/admin access.
- Telegram-connected trade creation and updates through the backend.
- Admin trade management, member/subscription management, bookings and trade history.
- Member trade journal with segment-based access controls.
- Public performance summary and legal/risk disclosure pages.
- Membership pricing currently displayed:
  - Options: ₹3,599 monthly / ₹10,797 quarterly.
  - Commodities: ₹3,599 monthly / ₹10,797 quarterly.
  - Options + Commodities: ₹6,669 monthly / ₹20,007 quarterly.
- Manual UPI payment flow is implemented: the membership form displays a payment QR/UPI intent with the selected plan amount, collects payment reference and screenshot evidence, and submits an application for admin review. Admin approval requires explicit confirmation that the funds are visible as credited in the bank before membership activation. No Razorpay integration is planned.

## Current 3D / brand experience update
- CSS-based 3D-inspired homepage hero with animated metallic core, orbit rings and floating candlesticks.
- Lightweight first-visit brand intro with logo reveal, animated market candles and a Skip control.
- Intro is skipped for reduced-motion preferences and the admin deep link; it is shown once per browser where local storage is available.
- Visuals use CSS only, avoiding a heavy 3D rendering dependency. Confirm performance and appearance on mobile before further effects.

## Next priorities
1. Verify the new homepage hero and launch intro on desktop and Samsung Galaxy Z Fold 7; check that login, member access, admin access and page navigation remain unaffected.
2. Optimize Admin View Trades and Manage Members loading. Current admin lists fetch up to 300 trades and up to 500 memberships; profile cold starts and database response times need measurement before changing query behavior.
3. Complete payment integration, server-side payment verification, renewal/reactivation and membership lifecycle testing before accepting subscriptions.
4. Complete Telegram webhook secret and rate-limit runtime tests; verify segment-specific trade ingestion and commodity contract specs before enabling commodity automation.
5. Review legal wording, certificate details, privacy/data-flow statements and support contact with qualified compliance/legal support.

## Future upgrades — deferred
- Revisit the dashboard reference video and plan its requested dashboard features for Admin and Member areas. This is deliberately deferred; no unreviewed video features should be added to the live workflow yet.
- Further premium 3D launch/hero polish, optional motion depth and branded transitions after current 3D changes are tested.
- Profit Pulse AI Studio (separate future project): evaluate Google Antigravity for AI-assisted development/workflow orchestration; keep FFmpeg as a core video-processing component and evaluate Ghost Editor and other suitable video tools. Do not start this until the main Profit Pulse Trader website is completed and verified.
- Instagram automation, Profit Pulse Journal and Profit Pulse Scanner remain future ideas, not active implementation work.

## Safety and release discipline
- Preserve existing trade, membership, authentication, Telegram and P&L behavior during visual upgrades.
- Distinguish GitHub commits from GitHub Pages/Render deployment and runtime verification.
- Never describe checkout as live until payment provider setup and server-side verification have been tested.
