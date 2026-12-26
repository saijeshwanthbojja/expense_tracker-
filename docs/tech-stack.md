# Technology Stack

## Frontend (`p1/`)
- Vanilla HTML5, CSS3 (`p1/shared.css` graphite dark ramp + emerald accent `#4cc38a`), ES6+ JavaScript (`p1/shared.js`)
- Persistence: `localStorage` (`spendwise_transactions`, `spendwise_wallets`, `spendwise_budgets`, `spendwise_daily_limit`, plus offline fallback state for Change Exchange)
- Zero frontend build step (served statically by Express)

## Backend (`p1/server.js` + `p1/routes/changeExchange.js`)
- Node.js (v22+) + Express `^4.19.2` (modular `express.Router()` per Context7 Express 4.21.2 docs)
- Existing dependencies: `bcryptjs`, `cors`, `express`
- Verification: Node built-in `node:test` + `node:assert` + `fetch` (zero extra dev dependencies)
