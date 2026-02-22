# Inference for Pairwise Delta Usability Model
import os
import joblib
import numpy as np
import textstat
from sentence_transformers import SentenceTransformer

MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    "models",
    "cognitive_load_model.pkl"
)
loaded = joblib.load(MODEL_PATH)
model = loaded["model"]
scaler = loaded["scaler"]
embedding_model_name = loaded["embedding_model"]

embedder = SentenceTransformer(
    embedding_model_name,
    local_files_only=True
)


def readability_features(text):
    words = text.split()
    return [
        textstat.flesch_reading_ease(text),
        textstat.gunning_fog(text),
        textstat.smog_index(text),
        len(words),
        textstat.sentence_count(text)
    ]


def predict_cognitive_load(original_text, rewritten_text):

    original_text = str(original_text)
    rewritten_text = str(rewritten_text)

    orig_emb = embedder.encode(original_text)
    rew_emb = embedder.encode(rewritten_text)

    emb_diff = orig_emb - rew_emb

    orig_read = readability_features(original_text)
    rew_read = readability_features(rewritten_text)

    read_diff = np.array(orig_read) - np.array(rew_read)

    combined_features = np.concatenate([emb_diff, read_diff])

    predicted_improvement = model.predict([combined_features])[0]

    # Already scaled 0–100
    return round(float(predicted_improvement), 2)