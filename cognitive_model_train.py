# Pairwise Delta Usability Model (0–100 improvement scale)

import os
import joblib
import numpy as np
import pandas as pd
import textstat
from sentence_transformers import SentenceTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import mean_absolute_error, r2_score

# Load Dataset
df = pd.read_excel("mydata.xlsx")

df = df.rename(columns={
    df.columns[0]: "original_text",
    df.columns[1]: "rewritten_text"
})

df = df.dropna(subset=["original_text", "rewritten_text"])

# Load Embedding Model
embedder = SentenceTransformer(
    "all-MiniLM-L6-v2",
    local_files_only=True
)
#  Feature Functions
def readability_features(text):
    words = text.split()
    return [
        textstat.flesch_reading_ease(text),
        textstat.gunning_fog(text),
        textstat.smog_index(text),
        len(words),
        textstat.sentence_count(text)
    ]

X = []
y_raw = []

for _, row in df.iterrows():

    original = str(row["original_text"])
    rewritten = str(row["rewritten_text"])

    # Embeddings
    orig_emb = embedder.encode(original)
    rew_emb = embedder.encode(rewritten)

    # Embedding difference (captures semantic shift)
    emb_diff = orig_emb - rew_emb

    # Readability difference
    orig_read = readability_features(original)
    rew_read = readability_features(rewritten)
    read_diff = np.array(orig_read) - np.array(rew_read)
    # Combine semantic + structural delta
    combined_features = np.concatenate([emb_diff, read_diff])
    X.append(combined_features)
    # Improvement = reduction in complexity
    orig_complexity = (100 - textstat.flesch_reading_ease(original)) + textstat.gunning_fog(original)
    rew_complexity = (100 - textstat.flesch_reading_ease(rewritten)) + textstat.gunning_fog(rewritten)

    delta = orig_complexity - rew_complexity
    y_raw.append(delta)


X = np.array(X)
y_raw = np.array(y_raw).reshape(-1, 1)

# Normalize Improvement to 0–100

scaler = MinMaxScaler(feature_range=(0, 100))
y = scaler.fit_transform(y_raw).flatten()

# Train Model
model = RandomForestRegressor(
    n_estimators=200,
    random_state=42
)

cv_scores = cross_val_score(model, X, y, cv=5, scoring="r2")
print("Average CV R2:", cv_scores.mean())

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
model.fit(X_train, y_train)
preds = model.predict(X_test)
print("Test MAE:", mean_absolute_error(y_test, preds))
print("Test R2:", r2_score(y_test, preds))
# Save Model
os.makedirs("backend/models", exist_ok=True)
joblib.dump({
    "model": model,
    "scaler": scaler,
    "embedding_model": "all-MiniLM-L6-v2"
}, "backend/models/cognitive_load_model.pkl")

print("Pairwise delta usability model saved successfully.")