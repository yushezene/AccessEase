"""M2: AI Website Accessibility Assistant (Gemini-powered text rewriting)."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime
import asyncio
import os
import re
from bson import ObjectId
try:
    import google.generativeai as genai
except ImportError:  # pragma: no cover - handled at runtime
    genai = None

try:
    from openpyxl import load_workbook
except ImportError:  # pragma: no cover - handled at runtime
    load_workbook = None

# Optional cognitive-load predictor (best-effort import)
_predict_cognitive_load = None
for _imp in (
    "from .cognitive_model_inference import predict_cognitive_load as _predict_cognitive_load",
    "from cognitive_model_inference import predict_cognitive_load as _predict_cognitive_load",
    "from backend.cognitive_model_inference import predict_cognitive_load as _predict_cognitive_load",
):
    try:
        exec(_imp)
        break
    except Exception:
        _predict_cognitive_load = None


def _append_debug_log(line: str) -> None:
    """Append a short debug line to backend/debug.log (best-effort)."""
    try:
        log_path = os.path.join(os.path.dirname(__file__), "debug.log")
        with open(log_path, "a", encoding="utf-8") as fh:
            fh.write(f"{datetime.utcnow().isoformat()} {line}\n")
    except Exception:
        # Never raise logging errors
        pass

# from main.py
db = None

router = APIRouter(prefix="/ai", tags=["AI Accessibility Assistant"])

class RewriteRequest(BaseModel):
    text: str = Field(..., min_length=10, description="Text to rewrite")
    mode: str
    user_id: Optional[str] = None

class RewriteResponse(BaseModel):
    rewritten: str
    original: str
    mode: str
    timestamp: str
    insights_used: Optional[str] = None
    original_score: Optional[float] = None
    new_score: Optional[float] = None
    improvement_percent: Optional[float] = None


class SearchTopicsRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=500, description="Accessibility topic to search")


class SearchTopicsResponse(BaseModel):
    answer: str
    resources: Optional[list] = None  # [{ "title": str, "url": str, "type": "wcag"|"article"|"tool" }]

MODE_PROFILES: Dict[str, Dict[str, str]] = {
    "simplified_language": {
        "label": "Simplified Language Mode",
        "goal": "Replace difficult vocabulary or jargon with simpler wording.",
        "rules": (
            "Use simple, familiar words. Avoid jargon and define necessary acronyms. "
            "Keep sentences short and concrete. Maintain the original meaning."
        )
    },
    "enhanced_readability": {
        "label": "Enhanced Readability Mode",
        "goal": "Shorten long or complex sentences for easy reading.",
        "rules": (
            "Limit sentences to 10-15 words when possible. Use active voice. "
            "Break long paragraphs into shorter ones. Keep punctuation simple."
        )
    },
    "cognitive_load_reduction": {
        "label": "Cognitive Load Reduction Mode",
        "goal": "Remove unnecessary details and focus on key ideas.",
        "rules": (
            "Keep only essential information. Use one idea per sentence. "
            "Remove tangents and extra qualifiers. Use short paragraphs."
        )
    },
    "distraction_reduced_focus": {
        "label": "Distraction-Reduced Focus Mode",
        "goal": "Improve structure and formatting for calm scanning.",
        "rules": (
            "Use clear headings, bullet points, and short paragraphs. "
            "Make key information stand out. Be direct and concise."
        )
    },
    "visual_comfort_clarity": {
        "label": "Visual Comfort & Clarity Mode",
        "goal": "Improve visual readability with spacing and layout cues.",
        "rules": (
            "Use short lines, consistent spacing, and clean formatting. "
            "Prefer lists where helpful. Keep the layout easy to scan."
        )
    }
}

def init_aiassistant_module(database):
    """Initialize the AI assistant module with database connection."""
    global db
    db = database

def _sanitize_snippet(text: str) -> str:
    cleaned = re.sub(r"\b[\w\.-]+@[\w\.-]+\.\w+\b", "[redacted]", text)
    cleaned = re.sub(r"\b\d{7,}\b", "[redacted]", cleaned)
    return cleaned.strip()

def _get_mode_specific_examples(mode_key: str) -> Optional[Dict[str, Any]]:
    """Extract before/after examples and insights for a specific mode from survey data."""
    if load_workbook is None:
        return None

    custom_path = os.getenv("ACCESSEASE_SURVEY_PATH")
    default_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "AccessEase  (Responses).xlsx")
    )
    file_path = custom_path or default_path

    if not os.path.exists(file_path):
        return None

    try:
        workbook = load_workbook(file_path, data_only=True)
        sheet = workbook.active
        rows = list(sheet.iter_rows(values_only=True))
        if not rows or len(rows) < 2:
            return None

        headers = [str(h).strip() if h else "" for h in rows[0]]
        data_rows = rows[1:]
        
        # Find column indices
        before_col_idx = None
        after_col_idx = None
        issues_col_idx = None
        mode_col_idx = None
        
        for idx, header in enumerate(headers):
            header_lower = str(header).lower().replace('\n', ' ').replace('\r', ' ')
            if "paste a short piece" in header_lower or "difficult to read" in header_lower:
                before_col_idx = idx
            elif "how would you rewrite" in header_lower or "easier to read" in header_lower:
                after_col_idx = idx
            elif "what issues did you notice" in header_lower:
                issues_col_idx = idx
            elif header == "Mode" or (header and "mode" in header_lower and len(header_lower) < 10):
                mode_col_idx = idx
        
        if before_col_idx is None or after_col_idx is None or mode_col_idx is None:
            return None
        
        # Filter rows for this mode
        mode_examples = []
        mode_issues = []
        
        for row in data_rows:
            if len(row) <= max(before_col_idx, after_col_idx, mode_col_idx):
                continue
            
            # Get mode from Mode column
            row_mode = str(row[mode_col_idx]).strip() if row[mode_col_idx] else ""
            
            if row_mode != mode_key:
                continue
            
            # Collect examples
            if len(mode_examples) < 2:
                before_text = str(row[before_col_idx]).strip() if row[before_col_idx] else ""
                after_text = str(row[after_col_idx]).strip() if row[after_col_idx] else ""
                
                if before_text and after_text and len(before_text) > 20 and len(after_text) > 20:
                    before_clean = _sanitize_snippet(before_text)
                    after_clean = _sanitize_snippet(after_text)
                    if before_clean and after_clean:
                        mode_examples.append({
                            "before": before_clean[:300],  # Limit length
                            "after": after_clean[:300]
                        })
            
            # Collect issues
            if issues_col_idx is not None and len(mode_issues) < 3 and row[issues_col_idx]:
                issue_text = str(row[issues_col_idx]).strip()
                if issue_text and issue_text not in mode_issues:
                    mode_issues.append(issue_text[:150])
            
            # Stop if we have enough examples and issues
            if len(mode_examples) >= 2 and len(mode_issues) >= 3:
                break
        
        if not mode_examples:
            return None
        
        return {
            "examples": mode_examples,
            "common_issues": mode_issues[:3] if mode_issues else []
        }
    except Exception as e:
        print(f"Error loading survey data: {e}")
        return None

def _summarize_survey_data() -> Optional[str]:
    """Get general survey insights (legacy function for backward compatibility)."""
    if load_workbook is None:
        return None

    custom_path = os.getenv("ACCESSEASE_SURVEY_PATH")
    default_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "AccessEase  (Responses).xlsx")
    )
    file_path = custom_path or default_path

    if not os.path.exists(file_path):
        return None

    try:
        workbook = load_workbook(file_path, data_only=True)
        sheet = workbook.active
        rows = list(sheet.iter_rows(values_only=True))
        if not rows or len(rows) < 2:
            return None

        data_rows = rows[1:]
        response_count = len(data_rows)
        
        # Find Mode column
        headers = [str(h).strip() if h else "" for h in rows[0]]
        mode_col_idx = None
        for idx, header in enumerate(headers):
            if header == "Mode" or (header and "mode" in str(header).lower() and len(str(header).lower()) < 10):
                mode_col_idx = idx
                break
        
        mode_counts = {}
        if mode_col_idx is not None:
            for row in data_rows:
                if len(row) > mode_col_idx and row[mode_col_idx]:
                    mode = str(row[mode_col_idx]).strip()
                    if mode:
                        mode_counts[mode] = mode_counts.get(mode, 0) + 1
        
        if mode_counts:
            mode_summary = ", ".join([f"{k}: {v}" for k, v in sorted(mode_counts.items())])
            return f"Based on {response_count} real user responses. Mode distribution: {mode_summary}."
        
        return f"Based on {response_count} real user responses from accessibility research."
    except Exception:
        return None

SURVEY_INSIGHTS = _summarize_survey_data()

def _build_prompt(text: str, mode_key: str) -> str:
    mode = MODE_PROFILES[mode_key]
    
    # Get mode-specific examples from survey data
    mode_data = _get_mode_specific_examples(mode_key)
    
    # Build examples section
    examples_block = ""
    if mode_data and mode_data.get("examples"):
        examples_block = "\n\nReal user examples from research:\n"
        for i, ex in enumerate(mode_data["examples"][:2], 1):
            examples_block += f"\nExample {i}:\n"
            examples_block += f"Before: {ex['before']}\n"
            examples_block += f"After: {ex['after']}\n"
    
    # Build common issues section
    issues_block = ""
    if mode_data and mode_data.get("common_issues"):
        issues_block = "\n\nCommon issues users reported for this mode:\n"
        for issue in mode_data["common_issues"]:
            issues_block += f"- {issue}\n"
    
    # General insights
    insights_block = f"\n\nResearch context: {SURVEY_INSIGHTS}\n" if SURVEY_INSIGHTS else ""
    
    return (
        "You are the AccessEase2 AI Website Accessibility Assistant.\n"
        "Rewrite the provided text for usability and accessibility improvements.\n"
        "Do not make medical or diagnostic assumptions. Preserve the original meaning.\n"
        "Avoid adding new facts. Use clear, supportive language.\n"
        "Make the selected mode's style distinct and consistent.\n"
        "Return only the rewritten text.\n\n"
        f"Mode: {mode['label']}\n"
        f"Goal: {mode['goal']}\n"
        f"Rules: {mode['rules']}\n"
        f"{examples_block}"
        f"{issues_block}"
        f"{insights_block}\n"
        "Text to rewrite:\n"
        f"{text}"
    )

@router.post("/rewrite", response_model=RewriteResponse)
async def rewrite_text(payload: RewriteRequest):
    if genai is None:
        raise HTTPException(500, "Gemini SDK not installed. Add google-generativeai to requirements.")

    if payload.mode not in MODE_PROFILES:
        raise HTTPException(400, "Unsupported mode.")

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(500, "GEMINI_API_KEY is not configured.")

    genai.configure(api_key=api_key)
    model_name = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
    model = genai.GenerativeModel(model_name)

    # Attempt to score original text if predictor available
    original_score = None
    if _predict_cognitive_load is not None:
        try:
            original_score = float(_predict_cognitive_load(payload.text))
            _append_debug_log(f"USER:{payload.user_id or 'anon'} MODE:{payload.mode} ORIGINAL_UO_SCORE:{original_score}")
        except Exception as e:
            original_score = None
            _append_debug_log(f"USER:{payload.user_id or 'anon'} MODE:{payload.mode} ORIGINAL_UO_SCORE:ERROR {e}")

    prompt = _build_prompt(payload.text, payload.mode)

    rewrite_timeout = float(os.getenv("AI_REWRITE_TIMEOUT", "90"))  # seconds

    try:
        # Offload blocking Gemini call to a thread so the event loop stays responsive (Ctrl+C works).
        # Timeout so we don't hang when Gemini is slow (e.g. morning peak).
        input_tokens_estimate = len(payload.text.split()) * 1.3
        max_tokens = max(2000, int(input_tokens_estimate * 3))
        result = await asyncio.wait_for(
            asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={
                    "temperature": 0.4,
                    "top_p": 0.9,
                    "max_output_tokens": min(max_tokens, 8000)
                }
            ),
            timeout=rewrite_timeout
        )
    except asyncio.TimeoutError:
        raise HTTPException(504, "Rewrite timed out. Please try again or use shorter text.")
    except Exception as exc:
        raise HTTPException(500, f"Gemini request failed: {exc}") from exc

    rewritten = ""
    if hasattr(result, "text") and result.text:
        rewritten = result.text.strip()

    if not rewritten:
        raise HTTPException(500, "Empty response from Gemini.")

    if db is not None and payload.user_id:
        try:
            try:
                user_object_id = ObjectId(payload.user_id)
            except Exception:
                user_object_id = payload.user_id
            # Run DB writes in thread so event loop stays responsive
            def _save_rewrite():
                db.ai_rewrites.insert_one({
                    "user_id": user_object_id,
                    "mode": payload.mode,
                    "created_at": datetime.utcnow().isoformat(),
                    "input_length": len(payload.text),
                    "output_length": len(rewritten)
                })
                db.users.update_one(
                    {"_id": user_object_id},
                    {"$inc": {"usage_analytics.aiRewriteCount": 1}},
                    upsert=False
                )
            await asyncio.to_thread(_save_rewrite)
        except Exception:
            pass

    # Attempt to score rewritten text and compute improvement
    new_score = None
    improvement = None
    if _predict_cognitive_load is not None:
        try:
            new_score = float(_predict_cognitive_load(rewritten))
            if original_score is not None and original_score != 0:
                improvement = ((original_score - new_score) / abs(original_score)) * 100
                improvement = round(float(improvement), 2)
            _append_debug_log(f"USER:{payload.user_id or 'anon'} MODE:{payload.mode} NEW_UO_SCORE:{new_score} UO_IMPROVEMENT:{improvement}")
        except Exception as e:
            new_score = None
            improvement = None
            _append_debug_log(f"USER:{payload.user_id or 'anon'} MODE:{payload.mode} NEW_UO_SCORE:ERROR {e}")

    return RewriteResponse(
        rewritten=rewritten,
        original=payload.text,
        mode=payload.mode,
        timestamp=datetime.utcnow().isoformat(),
        insights_used=SURVEY_INSIGHTS,
        original_score=original_score,
        new_score=new_score,
        improvement_percent=improvement
    )


def _parse_search_resources(text: str) -> list:
    """Parse ---RESOURCES--- block into list of {title, url, type}. Lines: Title | URL or Title: URL."""
    resources = []
    if "---RESOURCES---" not in text:
        return resources
    block = text.split("---RESOURCES---")[-1].strip()
    for line in block.split("\n"):
        line = line.strip()
        if not line:
            continue
        title, url = "", ""
        if "|" in line:
            parts = line.split("|", 1)
            title = (parts[0].strip().strip("- ") or "").strip()
            url = (parts[1].strip() if len(parts) > 1 else "").strip()
        elif ":" in line and ("http" in line or "w3.org" in line or "www." in line):
            parts = line.split(":", 1)
            title = (parts[0].strip().strip("- ") or "").strip()
            url = (parts[1].strip() if len(parts) > 1 else "").strip()
        elif line.startswith("http"):
            url = line
            title = line.split("/")[-1].replace("-", " ").replace(".html", "")[:80]
        else:
            continue
        if not url or len(url) < 10:
            continue
        if not url.startswith("http"):
            url = "https://" + url.lstrip("/")
        if not title:
            title = url.split("/")[-1].replace("-", " ").replace(".html", "")[:80]
        rtype = "article"
        if "w3.org" in url or "WCAG" in (title or "").upper():
            rtype = "wcag"
        elif "webaim" in url.lower() or "a11y" in url.lower() or "checker" in (title or "").lower() or "tool" in (title or "").lower():
            rtype = "tool"
        resources.append({"title": title[:200], "url": url[:500], "type": rtype})
    return resources[:12]


@router.post("/search-topics", response_model=SearchTopicsResponse)
async def search_topics(payload: SearchTopicsRequest):
    """Return a descriptive answer and suggested resources, like static learning cards."""
    if genai is None:
        raise HTTPException(500, "Gemini SDK not installed. Add google-generativeai to requirements.")

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(500, "GEMINI_API_KEY is not configured.")

    genai.configure(api_key=api_key)
    model_name = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
    model = genai.GenerativeModel(model_name)

    prompt = (
        "You are an accessibility expert. Answer the following question in a detailed, descriptive way (like a short learning article). "
        "Use plain language. Do not make medical or diagnostic assumptions.\n\n"
        "Use markdown in your answer:\n"
        "- Section headings: ### CORE UNDERSTANDING and ### BEST PRACTICES (use ### exactly).\n"
        "- Bullet list: each line starting with - (hyphen and space).\n"
        "- Bold key terms with **text**.\n\n"
        "Structure:\n"
        "1) ### CORE UNDERSTANDING\n"
        "   Then 1-2 paragraphs at most explaining the topic (what it is, why it matters).\n\n"
        "2) ### BEST PRACTICES\n"
        "   Then 4-8 bullet points. One line per point: each point is a single line starting with - (e.g. - **Key phrase:** short explanation). Do not wrap one point across multiple lines.\n\n"
        "3) On a new line write exactly: ---RESOURCES---\n"
        "4) Then list 4-8 real links that are relevant to the question asked. Each line: Resource Title | https://full-url\n"
        "   Choose links that match the topic (e.g. for contrast use WCAG contrast + contrast checker; for ARIA use W3C ARIA + MDN ARIA; for forms use relevant WCAG + WebAIM).\n"
        "   You must output actual URLs. Do not say 'see WCAG' or 'search for X'—always output the full https:// URL.\n"
        "   Include at least one W3C/WCAG page, one WebAIM or A11y Project or MDN article, and one tool if relevant to the topic.\n"
        "   Format is the same for every topic: Title | https://... (one per line, no bullets).\n\n"
        "Total: 400-600 words for the main answer, then ---RESOURCES--- and 4-8 link lines.\n\n"
        f"Question: {payload.query.strip()}"
    )

    search_timeout = float(os.getenv("AI_SEARCH_TIMEOUT", "60"))  # seconds
    try:
        # Offload blocking Gemini call to a thread so the event loop stays responsive (Ctrl+C works).
        result = await asyncio.wait_for(
            asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={
                    "temperature": 0.3,
                    "max_output_tokens": 4096,
                },
            ),
            timeout=search_timeout
        )
    except asyncio.TimeoutError:
        raise HTTPException(504, "Search timed out. Please try again.")
    except Exception as exc:
        raise HTTPException(500, f"Gemini request failed: {exc}") from exc

    raw = ""
    if hasattr(result, "text") and result.text:
        raw = result.text.strip()

    if not raw:
        raise HTTPException(500, "Empty response from Gemini.")

    resources = _parse_search_resources(raw)
    answer = raw.split("---RESOURCES---")[0].strip() if "---RESOURCES---" in raw else raw

    return SearchTopicsResponse(answer=answer, resources=resources if resources else None)
