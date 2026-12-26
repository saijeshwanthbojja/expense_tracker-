# Spendwise — Expense Tracker

A personal cash-flow, daily allowance, and monthly budget tracker built for hybrid **Cash + UPI** spending. The repository is organized into clear, modular parts for the **dashboard**, **expenses & Change Exchange**, **budgeting & analytics**, **auth**, **shared utilities**, **PWA**, **servers**, **data (Kaggle & user expenses)**, **ML**, **docs**, and **prototypes**.

## Repository Structure

```text
expense_tracker-/
├── frontend/
│   ├── dashboard/          # Main Spendwise dashboard
│   │   └── dashboard.html
│   ├── expenses/           # Expense entry & Hyperlocal Change Exchange UI
│   │   ├── add-expense.html
│   │   └── change-exchange.html
│   ├── budgeting/          # Monthly budget, daily budget, analytics, subscriptions, workflow
│   │   ├── budget.html
│   │   ├── daily-budget.html
│   │   ├── analytics.html
│   │   ├── subscription.html
│   │   └── process.html
│   ├── auth/               # Landing, login, and registration pages
│   │   ├── index.html
│   │   ├── web.html
│   │   └── register.html
│   ├── shared/             # Shared styles, ledger/Cash-UPI split logic, notifications
│   │   ├── shared.css
│   │   ├── shared.js
│   │   └── notifications.js
│   └── pwa/                # PWA manifest, service worker, and icons
│       ├── manifest.webmanifest
│       ├── sw.js
│       └── icons/
├── app-server/             # Express server: serves all frontend parts, auth/OTP, Change Exchange API
│   ├── server.js
│   ├── routes/changeExchange.js
│   ├── tests/change-exchange.test.js
│   └── package.json
├── backend-api/            # MongoDB + JWT REST API (Express 5 + Mongoose, CORS, income delete)
│   ├── server.js
│   ├── config/db.js
│   ├── models/             # User, Expense, Income
│   ├── controllers/        # Auth, Expense, Income (incl. DELETE /api/income/:id)
│   ├── middleware/authMiddleware.js
│   └── routes/             # /api/auth, /api/expenses, /api/income
├── data/                   # Dedicated data folder
│   ├── README.md
│   ├── kaggle/             # Kaggle/external ML dataset (final_dataset.csv)
│   └── user-expenses/      # User expenditure exports / DB seed files (gitignored)
├── ml/                     # Expense categorization ML pipeline (Python)
│   ├── prepare_data.py
│   ├── train_model.py
│   └── expense_category_model.pkl
├── docs/                   # Product definition, tech stack, Change Exchange spec & plan
├── prototypes/             # Early login UI prototypes
├── .env.example
└── .gitignore
```

## Quick Start

### 1. Spendwise Web App + Change Exchange (`app-server/`)

`app-server/server.js` mounts every folder under `frontend/` at root URLs so all relative page links and assets work without changes.

```bash
cd app-server
npm install
npm start
# Runs on http://localhost:8000
```

Run tests:

```bash
cd app-server
npm test
```

### 2. MongoDB + JWT REST API (`backend-api/`)

Create a `.env` file from `.env.example`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

```bash
cd backend-api
npm install
npm start
# Runs on http://localhost:5000
```

### 3. ML Expense Categorization (`ml/` & `data/kaggle/`)

```bash
cd ml
python3 train_model.py
```

`prepare_data.py` and `train_model.py` automatically resolve `data/kaggle/final_dataset.csv` and `ml/expense_category_model.pkl`.
