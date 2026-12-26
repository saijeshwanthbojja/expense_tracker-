import pandas as pd
import os
import zipfile

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.normpath(os.path.join(BASE_DIR, "..", "data", "kaggle"))

EXISTING_FILE = os.path.join(DATASET_DIR, "final_dataset.csv")
AURORA_ZIP = os.path.join(DATASET_DIR, "auroragate.zip")
AURORA_TRAIN = os.path.join(DATASET_DIR, "train.csv")


# ==========================================================
# 1. Check AuroraGate dataset
# ==========================================================

if not os.path.exists(AURORA_TRAIN):

    if not os.path.exists(AURORA_ZIP):
        print("ERROR: auroragate.zip not found!")
        exit()

    print("Extracting AuroraGate ZIP...")

    with zipfile.ZipFile(AURORA_ZIP, "r") as zip_ref:
        zip_ref.extractall(DATASET_DIR)

    print("Extraction completed.")


print("\nUsing AuroraGate file:")
print(AURORA_TRAIN)


# ==========================================================
# 2. Load existing dataset
# ==========================================================

if not os.path.exists(EXISTING_FILE):
    print("ERROR: final_dataset.csv not found!")
    exit()

old_df = pd.read_csv(EXISTING_FILE)

print("\nExisting dataset:")
print(old_df.shape)


# ==========================================================
# 3. Load AuroraGate training data
# ==========================================================

aurora_df = pd.read_csv(AURORA_TRAIN)

print("\nAuroraGate dataset:")
print(aurora_df.shape)

print("\nAuroraGate columns:")
print(list(aurora_df.columns))


if "description" not in aurora_df.columns:
    print("ERROR: description column not found!")
    exit()

if "category" not in aurora_df.columns:
    print("ERROR: category column not found!")
    exit()


# Keep only required columns
aurora_df = aurora_df[["description", "category"]].copy()


# ==========================================================
# 4. Map AuroraGate categories to SpendWise categories
# ==========================================================

category_mapping = {

    "Food & Dining": "Food",
    "Groceries": "Food",

    "Transportation": "Transportation",
    "Travel": "Transportation",

    "Shopping": "Shopping",

    "Entertainment": "Entertainment",
    "Subscriptions": "Entertainment",

    "Bills & Utilities": "Bills & Utilities",

    "Health & Fitness": "Healthcare",

    "Miscellaneous": "Other"
}


aurora_df["category"] = aurora_df["category"].map(
    category_mapping
)


# Remove anything that could not be mapped
aurora_df = aurora_df.dropna(
    subset=["description", "category"]
)


# ==========================================================
# 5. Clean existing and AuroraGate data
# ==========================================================

old_df["description"] = (
    old_df["description"]
    .astype(str)
    .str.strip()
)

old_df["category"] = (
    old_df["category"]
    .astype(str)
    .str.strip()
)

aurora_df["description"] = (
    aurora_df["description"]
    .astype(str)
    .str.strip()
)

aurora_df["category"] = (
    aurora_df["category"]
    .astype(str)
    .str.strip()
)


# ==========================================================
# 6. Additional Education examples
# ==========================================================

education_data = [

    ("college tuition fee", "Education"),
    ("university tuition payment", "Education"),
    ("semester fee payment", "Education"),
    ("college semester fee", "Education"),
    ("university fee payment", "Education"),
    ("school tuition fee", "Education"),
    ("school fees payment", "Education"),
    ("school admission fee", "Education"),
    ("college admission fee", "Education"),
    ("university admission fee", "Education"),
    ("exam fee payment", "Education"),
    ("university exam fee", "Education"),
    ("college examination fee", "Education"),
    ("online programming course", "Education"),
    ("python programming course", "Education"),
    ("java programming course", "Education"),
    ("data science course", "Education"),
    ("machine learning course", "Education"),
    ("online coding course", "Education"),
    ("online education course", "Education"),
    ("udemy programming course", "Education"),
    ("coursera course payment", "Education"),
    ("coding bootcamp fee", "Education"),
    ("computer course fee", "Education"),
    ("english language course", "Education"),
    ("spoken english course", "Education"),
    ("online learning subscription", "Education"),
    ("college textbook purchase", "Education"),
    ("university textbook", "Education"),
    ("school textbook purchase", "Education"),
    ("engineering books", "Education"),
    ("programming books", "Education"),
    ("study books purchase", "Education"),
    ("academic books", "Education"),
    ("college stationery", "Education"),
    ("school stationery", "Education"),
    ("notebooks for college", "Education"),
    ("pens and notebooks for school", "Education"),
    ("educational materials", "Education"),
    ("college lab fee", "Education"),
    ("university lab fee", "Education"),
    ("student registration fee", "Education"),
    ("college registration fee", "Education"),
    ("online exam registration", "Education"),
    ("entrance exam fee", "Education"),
    ("competitive exam fee", "Education"),
    ("study material purchase", "Education"),
    ("educational software", "Education"),
    ("college project materials", "Education"),
    ("school project materials", "Education"),
    ("library fee", "Education"),
    ("college library fee", "Education"),
    ("university library payment", "Education"),
    ("tuition center fee", "Education"),
    ("coaching class fee", "Education"),
    ("competitive exam coaching", "Education"),
    ("math coaching class", "Education"),
    ("physics coaching class", "Education"),
    ("coding class payment", "Education"),
    ("college hostel education fee", "Education"),
    ("student course payment", "Education"),
    ("professional certification course", "Education"),
    ("technical certification fee", "Education"),
    ("online certification course", "Education"),
    ("skill development course", "Education"),
    ("digital learning course", "Education"),
    ("educational training fee", "Education"),
    ("classroom course fee", "Education"),
    ("school uniform purchase", "Education"),
    ("school supplies purchase", "Education"),
    ("college supplies purchase", "Education"),
    ("student ID card fee", "Education"),
    ("college workshop fee", "Education"),
    ("academic workshop registration", "Education"),
    ("seminar registration fee", "Education"),
    ("educational seminar", "Education"),
    ("college event registration", "Education"),
    ("student conference fee", "Education")
]


education_df = pd.DataFrame(
    education_data,
    columns=["description", "category"]
)


# ==========================================================
# 7. Additional Healthcare examples
# ==========================================================

healthcare_data = [

    ("hospital medical bill", "Healthcare"),
    ("hospital consultation", "Healthcare"),
    ("doctor consultation fee", "Healthcare"),
    ("doctor appointment", "Healthcare"),
    ("medical checkup", "Healthcare"),
    ("health checkup", "Healthcare"),
    ("clinic visit", "Healthcare"),
    ("clinic consultation", "Healthcare"),
    ("medical examination", "Healthcare"),
    ("blood test", "Healthcare"),
    ("laboratory test", "Healthcare"),
    ("medical test payment", "Healthcare"),
    ("diagnostic test", "Healthcare"),
    ("pathology test", "Healthcare"),
    ("pharmacy medicine purchase", "Healthcare"),
    ("medicine purchase", "Healthcare"),
    ("prescription medicine", "Healthcare"),
    ("medical store purchase", "Healthcare"),
    ("chemist medicine bill", "Healthcare"),
    ("prescription drugs", "Healthcare"),
    ("healthcare payment", "Healthcare"),
    ("dental checkup", "Healthcare"),
    ("dentist consultation", "Healthcare"),
    ("dental treatment", "Healthcare"),
    ("eye checkup", "Healthcare"),
    ("optical clinic", "Healthcare"),
    ("medical scan", "Healthcare"),
    ("xray scan", "Healthcare"),
    ("health screening", "Healthcare"),
    ("hospital treatment", "Healthcare")
]

healthcare_df = pd.DataFrame(
    healthcare_data,
    columns=["description", "category"]
)


# ==========================================================
# 8. Additional Bills & Utilities examples
# ==========================================================

bills_data = [

    ("electricity bill payment", "Bills & Utilities"),
    ("electricity bill", "Bills & Utilities"),
    ("power bill payment", "Bills & Utilities"),
    ("water bill payment", "Bills & Utilities"),
    ("water utility bill", "Bills & Utilities"),
    ("gas bill payment", "Bills & Utilities"),
    ("gas utility bill", "Bills & Utilities"),
    ("internet bill payment", "Bills & Utilities"),
    ("broadband bill", "Bills & Utilities"),
    ("wifi bill payment", "Bills & Utilities"),
    ("jio mobile recharge", "Bills & Utilities"),
    ("airtel mobile recharge", "Bills & Utilities"),
    ("mobile recharge", "Bills & Utilities"),
    ("phone bill payment", "Bills & Utilities"),
    ("mobile phone bill", "Bills & Utilities"),
    ("airtel internet bill", "Bills & Utilities"),
    ("jio internet bill", "Bills & Utilities"),
    ("vi mobile recharge", "Bills & Utilities"),
    ("bsnl broadband bill", "Bills & Utilities"),
    ("utility bill payment", "Bills & Utilities"),
    ("internet subscription bill", "Bills & Utilities"),
    ("telephone bill", "Bills & Utilities"),
    ("cable TV bill", "Bills & Utilities"),
    ("electricity recharge", "Bills & Utilities"),
    ("house utility payment", "Bills & Utilities")
]

bills_df = pd.DataFrame(
    bills_data,
    columns=["description", "category"]
)


# ==========================================================
# 9. Additional Other examples
# ==========================================================

other_data = [

    ("miscellaneous payment", "Other"),
    ("miscellaneous expense", "Other"),
    ("random miscellaneous payment", "Other"),
    ("general expense", "Other"),
    ("unknown payment", "Other"),
    ("miscellaneous transaction", "Other"),
    ("general payment", "Other"),
    ("other expense", "Other"),
    ("personal miscellaneous expense", "Other"),
    ("unclassified payment", "Other"),
    ("miscellaneous purchase", "Other"),
    ("small miscellaneous expense", "Other"),
    ("general transaction", "Other"),
    ("miscellaneous charge", "Other"),
    ("other payment", "Other"),
    ("miscellaneous spending", "Other"),
    ("unknown expense", "Other"),
    ("miscellaneous service payment", "Other"),
    ("general service payment", "Other"),
    ("unrecognized expense", "Other")
]

other_df = pd.DataFrame(
    other_data,
    columns=["description", "category"]
)


# ==========================================================
# 10. Combine everything
# ==========================================================

combined_df = pd.concat(
    [
        old_df,
        aurora_df,
        education_df,
        healthcare_df,
        bills_df,
        other_df
    ],
    ignore_index=True
)


print("\nCombined dataset BEFORE cleaning:")
print(combined_df.shape)


# ==========================================================
# 11. Remove empty descriptions
# ==========================================================

combined_df = combined_df[
    combined_df["description"].str.len() > 0
]


# ==========================================================
# 12. Remove exact duplicate rows
# ==========================================================

combined_df = combined_df.drop_duplicates(
    subset=["description", "category"]
)


# ==========================================================
# 13. Remove conflicting descriptions
# ==========================================================

category_counts = (
    combined_df
    .groupby("description")["category"]
    .nunique()
)


valid_descriptions = category_counts[
    category_counts == 1
].index


combined_df = combined_df[
    combined_df["description"].isin(valid_descriptions)
]


# ==========================================================
# 14. Shuffle dataset
# ==========================================================

combined_df = combined_df.sample(
    frac=1,
    random_state=42
).reset_index(drop=True)


# ==========================================================
# 15. Save final dataset
# ==========================================================

combined_df.to_csv(
    EXISTING_FILE,
    index=False
)


# ==========================================================
# 16. Final results
# ==========================================================

print("\n========================================")
print("DATA PREPARATION COMPLETED")
print("========================================")

print("\nFinal dataset size:")
print(combined_df.shape)

print("\nFinal category distribution:")

print(
    combined_df["category"].value_counts()
)

print("\nFinal categories:")

print(
    sorted(combined_df["category"].unique())
)

print("\nSaved file:")
print(EXISTING_FILE)