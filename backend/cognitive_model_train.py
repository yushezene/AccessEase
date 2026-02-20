# Train RandomForest model for cognitive load scoring

import os
import joblib
import numpy as np
import pandas as pd
import textstat
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, r2_score
# Feature Extraction (13 features)
def extract_features(text):
    if not isinstance(text, str):
        text = ""

    words = text.split()

    return {
        "flesch_reading_ease": textstat.flesch_reading_ease(text),
        "smog_index": textstat.smog_index(text),
        "flesch_kincaid_grade": textstat.flesch_kincaid_grade(text),
        "coleman_liau_index": textstat.coleman_liau_index(text),
        "automated_readability_index": textstat.automated_readability_index(text),
        "dale_chall_readability_score": textstat.dale_chall_readability_score(text),
        "difficult_words": textstat.difficult_words(text),
        "linsear_write_formula": textstat.linsear_write_formula(text),
        "gunning_fog": textstat.gunning_fog(text),
        "word_count": len(words),
        "char_count": len(text),
        "avg_word_length": np.mean([len(w) for w in words]) if words else 0.0,
        "sentence_count": textstat.sentence_count(text)
    }

# Load Dataset
df = pd.read_csv("final_training_data.csv")
texts = df["original_text"].astype(str)

# Build Feature Matrix
X = pd.DataFrame([extract_features(t) for t in texts])
# Synthetic Target
y = 100 - X["flesch_reading_ease"]
# Train Model
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
model = RandomForestRegressor(
    n_estimators=100,
    random_state=42
)
model.fit(X_train, y_train)
# Evaluate
preds = model.predict(X_test)
print("MSE:", mean_squared_error(y_test, preds))
print("R2:", r2_score(y_test, preds))
# Save Model
os.makedirs("backend/models", exist_ok=True)
joblib.dump({
    "model": model,
    "feature_columns": list(X.columns)  # IMPORTANT for inference consistency
}, "backend/models/cognitive_load_model.pkl")

print("Model saved to backend/models/cognitive_load_model.pkl")
