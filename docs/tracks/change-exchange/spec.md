# Track Spec: Hyperlocal Change Exchange MVP

## Functional Requirements
1. **Listings & Radar (`GET /api/change-exchange/listings`, `POST /api/change-exchange/listings`, `DELETE /api/change-exchange/listings/:id`)**
   - Support modes `have` (supplies small change) and `need` (wants small change for larger note).
   - Filter by `mode` and `maxDistance` (meters).
   - Every new listing gets a 30-minute auto-expiry (`expiresAt = now + 30 min`). Expired listings are hidden automatically.
   - Pre-seed 5 realistic trusted local anchor hubs (Canteen, Tea Stall, Xerox Shop, Pharmacy, Hostel Desk) to avoid the cold-start problem.
2. **Safe Handshake (`POST /api/change-exchange/listings/:id/match`, `POST /api/change-exchange/matches/:matchId/confirm`, `POST /api/change-exchange/matches/:matchId/cancel`)**
   - Matching transitions a listing to `matched` and generates a 4-digit numeric PIN (`1000–9999`).
   - Confirming requires the exact 4-digit PIN; wrong PIN returns HTTP `400`.
   - Successful confirmation transitions listing & match to `completed` and awards karma points (`+10` for supplying change, `+5` for completing a peer swap).
   - Canceling re-opens the listing to `active`.
3. **Status & Karma (`GET /api/change-exchange/status`)**
   - Returns current karma points, completed swaps count, active listings count, and active matches.
4. **Cash vs. UPI Retention Hook (`p1/change-exchange.html` + `getCashUpiSplit()` in `p1/shared.js`)**
   - Reads Spendwise transactions and displays today's Cash spend, UPI spend, Other spend, and Total.
   - One-tap cash logging presets write straight into `spendwise_transactions`.
   - Optional tip from a completed swap can be logged as a Cash expense in one click.

## Non-Functional Requirements
- Match Spendwise's existing graphite + emerald UI tokens.
- Keep existing auth routes and uncommitted edits intact.
- Strict input validation returning clear JSON errors (`400`, `404`, `409`).
- Offline-safe UI fallback if backend API is unreachable.
