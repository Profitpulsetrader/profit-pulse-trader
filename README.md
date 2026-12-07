# Profit Pulse Trader website preview

## What this build includes
- Dark, responsive public website.
- Public performance summary only (closed trades, win rate, wins/losses, monthly summary).
- Premium section describing full trade-by-trade access.
- Pricing: Options ₹3,500 monthly / ₹9,450 quarterly; Commodities ₹3,500 / ₹9,450; Combo ₹6,500 / ₹17,550.
- Admin/member UI direction and placeholders.
- Risk disclosure and no guaranteed-return language.

## Important status
This is a front-end design preview, NOT a live production membership system. It does not yet store trades, authenticate members, accept payments, verify Razorpay payments, send Telegram invites, or revoke expired access. Buttons clearly indicate setup pending. Do not accept real payments using this preview.

## Next implementation milestones
1. Provision Supabase project; apply database schema with separate public aggregate view and private trade rows.
2. Build authenticated admin panel to create/edit calls and close trades. Validate calculations (quantity, lots, charges, realized P&L) before publishing.
3. Publish only aggregate performance publicly. Full trade rows must be protected by server-side membership checks and Row Level Security.
4. Configure Razorpay orders and signature/webhook verification server-side. Never trust a client-side payment-success redirect.
5. Connect Telegram bot using server-side secret storage. Generate short-lived, single-use invite links only after verified payment. Store Telegram user ID and subscription expiry; schedule expiry removal.
6. Add automated database backups, export, error monitoring, and Git repository.

## Pricing math
Quarterly = 3 x monthly x 90%:
- Options: ₹10,500 - 10% = ₹9,450
- Commodities: ₹10,500 - 10% = ₹9,450
- Combo: ₹19,500 - 10% = ₹17,550

Monthly validity: 30 days. Quarterly validity: 90 days.
