# Track Plan: Hyperlocal Change Exchange MVP

- [x] Audit existing `smart-expense-tracker/p1` codebase and design system
- [x] Query Express 4.x modular router guidance via Context7 MCP
- [x] Write `conductor/` artifacts (`product.md`, `tech-stack.md`, `spec.md`, `plan.md`)
- [x] Create `p1/routes/changeExchange.js` with Express Router, validation, TTL expiry, PIN handshake, and karma tracking
- [x] Mount router in `p1/server.js` and export `app` safely for automated testing
- [x] Add `getCashUpiSplit()` and `change-exchange.html` icon/search entry in `p1/shared.js`
- [x] Build `p1/change-exchange.html` (Change Radar, Safe Handshake, Cash vs. UPI Split)
- [x] Add `Change Exchange` sidebar link across Spendwise HTML pages
- [x] Add `p1/tests/change-exchange.test.js` and run tests (4/4 passing)
- [x] Update plan status and summarize results clearly
