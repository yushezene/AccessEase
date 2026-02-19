# Lightweight inference helper for the cognitive load regressor.
import os
import joblib
import numpy as np
import textstat
from typing import List, Dict

_MODEL = None
_MODEL_META = None
_MODEL_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), 'models', 'cognitive_load_model.pkl'))


DEFAULT_FEATURES: List[str] = [
    'flesch_reading_ease', 'smog_index', 'flesch_kincaid_grade', 'coleman_liau_index',
    'automated_readability_index', 'dale_chall_readability_score', 'difficult_words',
    'linsear_write_formula', 'gunning_fog', 'word_count', 'char_count', 'avg_word_length',
    'sentence_count'
]


def _load_model():
    global _MODEL, _MODEL_META
    if _MODEL is not None:
        return _MODEL, _MODEL_META
    if not os.path.exists(_MODEL_PATH):
        raise FileNotFoundError(f"Cognitive load model not found at {_MODEL_PATH}. Run training script first.")

    loaded = joblib.load(_MODEL_PATH)
    # Support either raw estimator or a dict with metadata
    if isinstance(loaded, dict) and 'model' in loaded:
        _MODEL = loaded['model']
        _MODEL_META = {'feature_columns': loaded.get('feature_columns')}
    else:
        _MODEL = loaded
        _MODEL_META = {'feature_columns': None}

    return _MODEL, _MODEL_META


def _extract_feature_dict(text: str) -> Dict[str, float]:
    if not isinstance(text, str):
        text = ''
    d: Dict[str, float] = {}
    try:
        d['flesch_reading_ease'] = float(textstat.flesch_reading_ease(text) or 0.0)
    except Exception:
        d['flesch_reading_ease'] = 0.0
    try:
        d['smog_index'] = float(textstat.smog_index(text) or 0.0)
    except Exception:
        d['smog_index'] = 0.0
    try:
        d['flesch_kincaid_grade'] = float(textstat.flesch_kincaid_grade(text) or 0.0)
    except Exception:
        d['flesch_kincaid_grade'] = 0.0
    try:
        d['coleman_liau_index'] = float(textstat.coleman_liau_index(text) or 0.0)
    except Exception:
        d['coleman_liau_index'] = 0.0
    try:
        d['automated_readability_index'] = float(textstat.automated_readability_index(text) or 0.0)
    except Exception:
        d['automated_readability_index'] = 0.0
    try:
        d['dale_chall_readability_score'] = float(textstat.dale_chall_readability_score(text) or 0.0)
    except Exception:
        d['dale_chall_readability_score'] = 0.0
    try:
        d['difficult_words'] = float(textstat.difficult_words(text) or 0.0)
    except Exception:
        d['difficult_words'] = 0.0
    try:
        d['linsear_write_formula'] = float(textstat.linsear_write_formula(text) or 0.0)
    except Exception:
        d['linsear_write_formula'] = 0.0
    try:
        d['gunning_fog'] = float(textstat.gunning_fog(text) or 0.0)
    except Exception:
        d['gunning_fog'] = 0.0

    words = text.split()
    d['word_count'] = float(len(words))
    d['char_count'] = float(len(text))
    d['avg_word_length'] = float(np.mean([len(w) for w in words]) if words else 0.0)
    try:
        d['sentence_count'] = float(textstat.sentence_count(text) or 0.0)
    except Exception:
        d['sentence_count'] = 0.0

    return d


def predict_cognitive_load(text: str) -> float:
    """Return a rounded cognitive load score for `text`.

    Loads the model (and metadata) and builds a feature vector in the order
    expected by the model. Raises FileNotFoundError if model is missing.
    """
    model, meta = _load_model()
    feat_dict = _extract_feature_dict(text)
    cols = meta.get('feature_columns') if meta and meta.get('feature_columns') else DEFAULT_FEATURES
    # Build feature vector in cols order, missing keys -> 0.0
    vec = [float(feat_dict.get(c, 0.0)) for c in cols]
    arr = np.array([vec])
    pred = model.predict(arr)
    score = float(pred[0])
    return round(score, 2)
