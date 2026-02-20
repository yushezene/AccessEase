# Inference for Cognitive Load Model (Full Feature Version)

import joblib
import numpy as np
import textstat
import os

MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    "models",
    "cognitive_load_model.pkl"
)

# Load model + feature metadata
loaded = joblib.load(MODEL_PATH)

model = loaded["model"]
feature_columns = loaded["feature_columns"]


def extract_features(text):
    if not isinstance(text, str):
        text = ""

    words = text.split()

    features = {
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

    return features


def predict_cognitive_load(text):
    feature_dict = extract_features(text)

    # Build vector in SAME order used during training
    vector = [feature_dict.get(col, 0.0) for col in feature_columns]

    prediction = model.predict([vector])[0]

    return round(float(prediction), 2)
