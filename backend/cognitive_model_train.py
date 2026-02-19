# Train a lightweight RandomForest regressor to score text "usability optimization".
import argparse
import logging
import os
from pathlib import Path
from typing import Dict, Any

import joblib
import numpy as np
import pandas as pd

try:
    import textstat
except Exception as e:
    raise ImportError(
        "Missing dependency 'textstat'. Install with: pip install textstat"
    ) from e

from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_squared_error, r2_score
from sklearn.model_selection import train_test_split


logger = logging.getLogger("cognitive_train")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


def extract_features(text: str) -> Dict[str, Any]:
    """Extract a small, fast set of readability and length features."""
    if not isinstance(text, str):
        text = ""
    features: Dict[str, Any] = {}
    try:
        features["flesch_reading_ease"] = float(textstat.flesch_reading_ease(text))
    except Exception:
        features["flesch_reading_ease"] = 0.0
    try:
        features["smog_index"] = float(textstat.smog_index(text))
    except Exception:
        features["smog_index"] = 0.0
    try:
        features["flesch_kincaid_grade"] = float(textstat.flesch_kincaid_grade(text))
    except Exception:
        features["flesch_kincaid_grade"] = 0.0
    try:
        features["coleman_liau_index"] = float(textstat.coleman_liau_index(text))
    except Exception:
        features["coleman_liau_index"] = 0.0
    try:
        features["automated_readability_index"] = float(textstat.automated_readability_index(text))
    except Exception:
        features["automated_readability_index"] = 0.0
    try:
        features["dale_chall_readability_score"] = float(textstat.dale_chall_readability_score(text))
    except Exception:
        features["dale_chall_readability_score"] = 0.0
    try:
        features["difficult_words"] = float(textstat.difficult_words(text))
    except Exception:
        features["difficult_words"] = 0.0
    try:
        features["linsear_write_formula"] = float(textstat.linsear_write_formula(text))
    except Exception:
        features["linsear_write_formula"] = 0.0
    try:
        features["gunning_fog"] = float(textstat.gunning_fog(text))
    except Exception:
        features["gunning_fog"] = 0.0

    # simple length-related features
    words = text.split()
    features["word_count"] = float(len(words))
    features["char_count"] = float(len(text))
    features["avg_word_length"] = float(np.mean([len(w) for w in words]) if words else 0.0)
    features["sentence_count"] = float(textstat.sentence_count(text))

    return features


def build_feature_matrix(texts):
    rows = [extract_features(t) for t in texts]
    return pd.DataFrame(rows)


def main():
    parser = argparse.ArgumentParser(description="Train a RandomForest regressor for text usability scoring")
    default_input = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "final_training_data.csv"))
    parser.add_argument("--input", "-i", default=default_input, help="Path to CSV with a `text` column")
    parser.add_argument("--output", "-o", default=os.path.abspath(os.path.join(os.path.dirname(__file__), "models", "cognitive_load_model.pkl")), help="Output model path")
    parser.add_argument("--test-size", type=float, default=0.2, help="Test split fraction")
    parser.add_argument("--random-state", type=int, default=42)
    parser.add_argument("--n-estimators", type=int, default=100)
    args = parser.parse_args()

    input_path = Path(args.input)
    output_path = Path(args.output)

    if not input_path.exists():
        logger.error("Input CSV not found: %s", input_path)
        raise SystemExit(1)

    df = pd.read_csv(input_path)
    # Detect usable text column
    text_column = None
    for candidate in ["text", "original_text", "rewritten_text"]:
        if candidate in df.columns:
            text_column = candidate
            break

    if text_column is None:
        logger.error("No suitable text column found in CSV.")
        raise SystemExit(1)

    # Determine target
    target_col = None
    for candidate in ("score", "target", "label"):
        if candidate in df.columns:
            target_col = candidate
            break

    if target_col is None:
        logger.info("No target column found. Creating synthetic target from Flesch Reading Ease (inverted).")
        df["_synthetic_score"] = df[text_column].apply(lambda t: 100.0 - (textstat.flesch_reading_ease(t) if isinstance(t, str) else 0.0))
        target_col = "_synthetic_score"

    logger.info("Building feature matrix for %d rows", len(df))
    X = build_feature_matrix(df[text_column].astype(str).tolist())
    y = df[target_col].astype(float).fillna(0.0).values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=args.test_size, random_state=args.random_state)

    logger.info("Training RandomForestRegressor on %d samples", len(X_train))
    model = RandomForestRegressor(n_estimators=args.n_estimators, random_state=args.random_state, n_jobs=-1)
    model.fit(X_train, y_train)

    preds = model.predict(X_test)
    mse = mean_squared_error(y_test, preds)
    r2 = r2_score(y_test, preds)
    logger.info("Test MSE: %.4f  R2: %.4f", mse, r2)

    # Ensure output dir exists
    output_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model, "feature_columns": list(X.columns)}, output_path)
    logger.info("Saved model to %s", output_path)

    # Print a few example predictions for sanity
    n_examples = min(5, len(X_test))
    if n_examples > 0:
        logger.info("Sample predictions (first %d):", n_examples)
        for i in range(n_examples):
            logger.info("pred=%.3f actual=%.3f features=%s", float(preds[i]), float(y_test[i]), X_test.iloc[i].to_dict())


if __name__ == "__main__":
    main()
