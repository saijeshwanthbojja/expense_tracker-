import os
import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer

from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC

from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support,
    classification_report,
    confusion_matrix
)


# ============================================================
# STEP 1: LOAD DATASET
# ============================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.normpath(os.path.join(BASE_DIR, "..", "data", "kaggle", "final_dataset.csv"))

if not os.path.exists(DATA_PATH):
    print("ERROR: final_dataset.csv was not found.")
    print("Expected location:", DATA_PATH)
    exit()

df = pd.read_csv(DATA_PATH)

print("\nDataset loaded successfully!")
print("Original records:", len(df))


# ============================================================
# STEP 2: CLEAN DATA
# ============================================================

df = df.dropna(subset=["description", "category"])

df["description"] = (
    df["description"]
    .astype(str)
    .str.lower()
    .str.strip()
)

df["category"] = (
    df["category"]
    .astype(str)
    .str.strip()
)


# Remove empty descriptions
df = df[df["description"] != ""]


# Remove exact duplicate description + category
df = df.drop_duplicates(
    subset=["description", "category"]
)


# Remove the same description appearing with different categories
# This prevents ambiguous examples from entering the model.
description_counts = df.groupby("description")["category"].nunique()

ambiguous_descriptions = description_counts[
    description_counts > 1
].index

df = df[
    ~df["description"].isin(ambiguous_descriptions)
]


print("Records after cleaning:", len(df))


# ============================================================
# STEP 3: SHOW CATEGORY DISTRIBUTION
# ============================================================

print("\nCATEGORY DISTRIBUTION")
print("=" * 50)

category_counts = df["category"].value_counts()

print(category_counts)


# ============================================================
# STEP 4: INPUT AND TARGET
# ============================================================

X = df["description"]
y = df["category"]


# ============================================================
# STEP 5: TRAIN / TEST SPLIT
# ============================================================

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("\nTRAIN / TEST SPLIT")
print("=" * 50)

print("Training records:", len(X_train))
print("Testing records :", len(X_test))


# ============================================================
# STEP 6: CREATE MODELS
# ============================================================

models = {

    "Naive Bayes": Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                lowercase=True,
                ngram_range=(1, 2),
                sublinear_tf=True
            )
        ),
        (
            "classifier",
            MultinomialNB()
        )
    ]),

    "Logistic Regression": Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                lowercase=True,
                ngram_range=(1, 2),
                sublinear_tf=True
            )
        ),
        (
            "classifier",
            LogisticRegression(
                max_iter=2000,
                class_weight="balanced"
            )
        )
    ]),

    "Linear SVM": Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                lowercase=True,
                ngram_range=(1, 2),
                sublinear_tf=True
            )
        ),
        (
            "classifier",
            LinearSVC(
                class_weight="balanced"
            )
        )
    ])
}


# ============================================================
# STEP 7: TRAIN AND EVALUATE
# ============================================================

results = {}

trained_models = {}

for name, model in models.items():

    print("\n")
    print("=" * 60)
    print("TRAINING:", name)
    print("=" * 60)

    model.fit(X_train, y_train)

    predictions = model.predict(X_test)

    accuracy = accuracy_score(
        y_test,
        predictions
    )

    precision, recall, f1, _ = precision_recall_fscore_support(
        y_test,
        predictions,
        average="weighted",
        zero_division=0
    )

    results[name] = {
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1": f1
    }

    trained_models[name] = model

    print("\nAccuracy :", round(accuracy * 100, 2), "%")
    print("Precision:", round(precision * 100, 2), "%")
    print("Recall   :", round(recall * 100, 2), "%")
    print("F1 Score :", round(f1 * 100, 2), "%")

    print("\nClassification Report:")
    print(
        classification_report(
            y_test,
            predictions,
            zero_division=0
        )
    )

    print("Confusion Matrix:")
    print(
        confusion_matrix(
            y_test,
            predictions
        )
    )


# ============================================================
# STEP 8: MODEL COMPARISON
# ============================================================

print("\n\n")
print("=" * 70)
print("MODEL COMPARISON")
print("=" * 70)

print(
    f"{'Model':25}"
    f"{'Accuracy':12}"
    f"{'Precision':12}"
    f"{'Recall':12}"
    f"{'F1 Score':12}"
)

print("-" * 70)

for name, result in results.items():

    print(
        f"{name:25}"
        f"{result['accuracy'] * 100:10.2f}%  "
        f"{result['precision'] * 100:10.2f}%  "
        f"{result['recall'] * 100:10.2f}%  "
        f"{result['f1'] * 100:10.2f}%"
    )


# ============================================================
# STEP 9: SELECT BEST MODEL USING F1 SCORE
# ============================================================

best_model_name = max(
    results,
    key=lambda name: results[name]["f1"]
)

best_model = trained_models[best_model_name]

print("\n")
print("=" * 70)
print("SELECTED MODEL")
print("=" * 70)

print("Model selected:", best_model_name)
print(
    "F1 Score:",
    round(
        results[best_model_name]["f1"] * 100,
        2
    ),
    "%"
)


# ============================================================
# STEP 10: SAVE MODEL
# ============================================================

MODEL_PATH = os.path.join(BASE_DIR, "expense_category_model.pkl")

joblib.dump(
    best_model,
    MODEL_PATH
)

print("\nModel saved successfully!")
print("File:", MODEL_PATH)


# ============================================================
# STEP 11: TEST REALISTIC NEW EXPENSES
# ============================================================

test_expenses = [

    "swiggy biryani order",

    "zomato pizza delivery",

    "uber ride to college",

    "rapido bike ride",

    "flipkart mobile purchase",

    "myntra clothes order",

    "netflix monthly subscription",

    "movie ticket booking",

    "electricity bill payment",

    "jio mobile recharge",

    "airtel internet bill",

    "hospital medical bill",

    "pharmacy medicine purchase",

    "doctor consultation fee",

    "college tuition fee",

    "online programming course",

    "school books purchase",

    "random miscellaneous payment"
]


predicted_categories = best_model.predict(
    test_expenses
)


print("\n\n")
print("=" * 70)
print("REAL-WORLD EXPENSE TEST")
print("=" * 70)

for expense, category in zip(
    test_expenses,
    predicted_categories
):

    print(
        f"{expense:40} --> {category}"
    )


print("\n")
print("=" * 70)
print("STEP 3 COMPLETED")
print("=" * 70)