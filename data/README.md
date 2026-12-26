# Expense Tracker Data Folder

All datasets and expenditure records are stored here, separated from application source code and ML scripts.

## Structure

- `kaggle/` — External / Kaggle-derived datasets for training and evaluating the expense categorization model.
  - `final_dataset.csv` — **9,882 labeled expense records** across 8 categories (`description,category`), built by [`ml/prepare_data.py`](../ml/prepare_data.py) from the AuroraGate dataset (`auroragate.zip` / `train.csv`), INR/US merchant descriptions, and curated Education/Healthcare examples.
  - Category counts:
    - `Food`: 3,211
    - `Transportation`: 2,370
    - `Shopping`: 2,176
    - `Entertainment`: 640
    - `Healthcare`: 610
    - `Other`: 406
    - `Bills & Utilities`: 391
    - `Education`: 78
  - Raw/intermediate downloads (`*.zip`, `train.csv`, `test.csv`, `sample_submission.csv`, `final_dataset_v2.csv`) are gitignored.

- `user-expenses/` — Reserved for user expenditure exports, CSV/JSON backups, or database seed files.
  - Contents (except `.gitkeep` and `README.md`) are **gitignored** by default so personal expense records are never accidentally pushed to a public GitHub repository.
  - Live app data is stored in `localStorage` (`spendwise_transactions`, `spendwise_wallets`, `spendwise_budgets`, `spendwise_daily_limit`) for the frontend and in MongoDB (`User`, `Expense`, `Income`) for `backend-api/`.
