from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, EmailStr
from pymongo import MongoClient
from bson import ObjectId
from typing import Optional, Dict, Any
import os
import requests
from bs4 import BeautifulSoup
from datetime import datetime
import re
from io import BytesIO
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
# MongoDB
mongo_uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017/")
client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
db = client["accessease2"]

app = FastAPI(title="AccessEase2 API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)
# Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    role: Optional[str] = "developer"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserPreferencesUpdate(BaseModel):
    preferences: Dict[str, Any]

class LearningProgressUpdate(BaseModel):
    completed_conditions: Optional[list] = []
    completed_sections: Optional[Dict[str, list]] = {}
    quiz_scores: Optional[Dict[str, int]] = {}
    last_viewed: Optional[str] = None

class ScanRequest(BaseModel):
    url: Optional[str] = None
    html_content: Optional[str] = None
    source_url: Optional[str] = None  # Original URL for localhost scans
    user_id: Optional[str] = None

class PDFExportRequest(BaseModel):
    scanResult: Dict[str, Any]

# Default preferences
def get_default_preferences():
    return {
        "accessibility_preset": "none",
        "high_contrast": False,
        "high_luminance_boost": False,
        "colorblind_deutan": False,
        "colorblind_protan": False,
        "colorblind_tritan": False,
        "readability_font": False,
        "text_spacing": False,
        "cognitive_focus": False,
        "reduced_motion": False,
        "visual_focus_mask": False,
        "reading_contrast_sepia": False,
        "enhanced_readability_mode": False,
        "larger_text": False,
        "ai_mode": "enhanced_readability"  # Options: enhanced_readability, distraction_reduced_focus, simplified_language, cognitive_load_reduction, visual_comfort_clarity
    }
# Endpoints
@app.get("/")
async def root():
    return {"message": "AccessEase2 API"}

@app.get("/health")
async def health():
    return {"status": "ok"}

@app.post("/auth/register")
async def register(data: UserRegister):
    if db.users.find_one({"email": data.email}):
        raise HTTPException(400, "User exists")
    
    role = data.role if data.role in ["developer", "accessibility_user"] else "developer"
    
    user = {
        "email": data.email,
        "password": data.password,
        "role": role,
        "ai_mode": "enhanced_readability",
        "preferences": get_default_preferences()
    }
    
    result = db.users.insert_one(user)
    user_id = str(result.inserted_id)
    
    return {
        "user": {
            "user_id": user_id,
            "email": data.email,
            "role": role,
            "ai_mode": "enhanced_readability",
            "preferences": get_default_preferences()
        }
    }

@app.post("/auth/login")
async def login(data: UserLogin):
    user = db.users.find_one({"email": data.email})
    
    if not user or user.get("password") != data.password:
        raise HTTPException(401, "Invalid credentials")
    
    return {
        "user": {
            "user_id": str(user["_id"]),
            "email": user["email"],
            "role": user.get("role", "developer"),
            "ai_mode": user.get("ai_mode", "enhanced_readability"),
            "preferences": user.get("preferences", get_default_preferences())
        }
    }

@app.get("/auth/me/{user_id}")
async def get_user(user_id: str):
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    return {
        "user": {
            "user_id": str(user["_id"]),
            "email": user["email"],
            "role": user.get("role", "developer"),
            "ai_mode": user.get("ai_mode", "enhanced_readability"),
            "preferences": user.get("preferences", get_default_preferences())
        }
    }

@app.get("/user/{user_id}/preferences")
async def get_preferences(user_id: str):
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    return {
        "preferences": user.get("preferences", get_default_preferences()),
        "role": user.get("role", "developer")
    }

@app.put("/user/{user_id}/preferences")
async def update_preferences(user_id: str, data: UserPreferencesUpdate):
    result = db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"preferences": data.preferences}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    
    return {"updated": True, "preferences": data.preferences}

@app.get("/user/{user_id}/learning-progress")
async def get_learning_progress(user_id: str):
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    # Get learning progress or return defaults
    learning_progress = user.get("learning_progress", {})
    
    return {
        "completed_conditions": learning_progress.get("completed_conditions", []),
        "completed_sections": learning_progress.get("completed_sections", {}),
        "quiz_scores": learning_progress.get("quiz_scores", {}),
        "last_viewed": learning_progress.get("last_viewed", None)
    }

@app.put("/user/{user_id}/learning-progress")
async def update_learning_progress(user_id: str, data: LearningProgressUpdate):
    # Update learning progress as embedded document
    update_data = {
        "learning_progress": {
            "completed_conditions": data.completed_conditions or [],
            "completed_sections": data.completed_sections or {},
            "quiz_scores": data.quiz_scores or {},
            "last_viewed": data.last_viewed
        }
    }
    
    result = db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    
    return {
        "updated": True,
        "learning_progress": update_data["learning_progress"]
    }

# WCAG Scanning Functions
def calculate_contrast_ratio(color1: str, color2: str) -> float:
    """Calculate WCAG contrast ratio between two colors"""
    def hex_to_rgb(hex_color: str):
        hex_color = hex_color.lstrip('#')
        return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))
    
    def get_luminance(rgb):
        r, g, b = [x / 255.0 for x in rgb]
        r = ((r + 0.055) / 1.055) ** 2.4 if r > 0.03928 else r / 12.92
        g = ((g + 0.055) / 1.055) ** 2.4 if g > 0.03928 else g / 12.92
        b = ((b + 0.055) / 1.055) ** 2.4 if b > 0.03928 else b / 12.92
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    
    try:
        rgb1 = hex_to_rgb(color1)
        rgb2 = hex_to_rgb(color2)
        l1 = get_luminance(rgb1)
        l2 = get_luminance(rgb2)
        lighter = max(l1, l2)
        darker = min(l1, l2)
        return (lighter + 0.05) / (darker + 0.05)
    except:
        return 0.0

def generate_selector(elem) -> str:
    """Generate a specific CSS selector for an element"""
    parts = []
    if elem.get('id'):
        return f"#{elem.get('id')}"
    parts.append(elem.name)
    if elem.get('class'):
        classes = ' '.join(elem.get('class', []))
        parts.append(f".{classes.replace(' ', '.')}")
    if elem.get('name'):
        parts.append(f"[name='{elem.get('name')}']")
    if elem.get('type'):
        parts.append(f"[type='{elem.get('type')}']")
    if elem.get('href') and len(elem.get('href', '')) < 100:
        parts.append(f"[href='{elem.get('href')}']")
    return ' '.join(parts) if parts else elem.name

def scan_website(url: str = None, html_content: str = None, source_url: str = None) -> Dict[str, Any]:
    """
    Professional WCAG 2.1 compliance scanner with detailed, actionable findings.
    
    Features:
    - Specific CSS selectors for precise element identification
    - Detailed error messages with actual values and context
    - Realistic code examples showing before/after fixes
    - Actionable recommendations with implementation guidance
    - Context-aware severity assessment
    - Developer-friendly explanations of accessibility impact
    
    Can scan from URL or HTML content (for localhost scanning via browser).
    """
    issues = []
    scan_url = url or source_url or "localhost"
    
    try:
        if html_content:
            # Use provided HTML content (from browser for localhost)
            soup = BeautifulSoup(html_content, 'html.parser')
        else:
            # Fetch from URL
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
            response = requests.get(url, headers=headers, timeout=15, allow_redirects=True)
            response.raise_for_status()
            soup = BeautifulSoup(response.text, 'html.parser')
        
        # 1. Missing alt text on images - Enhanced with context
        images = soup.find_all('img')
        for img in images:
            if img.get('aria-hidden') == 'true' or img.get('role') == 'presentation':
                continue
            src = img.get('src', '') or img.get('data-src', '')
            alt = img.get('alt')
            img_id = img.get('id', '')
            img_class = ' '.join(img.get('class', [])) if img.get('class') else ''
            
            if alt is None:
                # Check if decorative (common patterns)
                is_decorative = any(x in src.lower() for x in ['icon', 'spacer', 'divider', 'bullet', 'arrow', 'decoration']) if src else False
                selector = generate_selector(img)
                issues.append({
                    "id": f"img-{len(issues)}",
                    "type": "Missing Alternative Text" if not is_decorative else "Decorative Image Missing Empty Alt",
                    "severity": "medium" if is_decorative else "high",
                    "category": "images",
                    "message": f"Image at '{src[:60]}{'...' if len(src) > 60 else ''}' missing alt attribute. {'This appears to be decorative.' if is_decorative else 'Screen readers cannot describe this image to users.'}",
                    "element": str(img)[:150],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "1.1.1 Non-text Content",
                    "beforeCode": f"<img src=\"{src}\"{' id=\"' + img_id + '\"' if img_id else ''}{' class=\"' + img_class + '\"' if img_class else ''} />",
                    "afterCode": f"<img src=\"{src}\"{' id=\"' + img_id + '\"' if img_id else ''}{' class=\"' + img_class + '\"' if img_class else ''} alt=\"{'' if is_decorative else 'Descriptive text explaining the image content and purpose'}\" />",
                    "recommendation": f"{'Add alt=\"\" for this decorative image, or use aria-hidden=\"true\" if it provides no information.' if is_decorative else 'Add descriptive alt text that conveys the image\'s purpose. Example: \"Company logo\" or \"Photo of team meeting\". Avoid generic text like \"image\" or \"photo\".'}"
                })
            elif alt and len(alt.strip()) < 3:
                selector = generate_selector(img)
                issues.append({
                    "id": f"img-short-{len(issues)}",
                    "type": "Insufficient Alt Text",
                    "severity": "medium",
                    "category": "images",
                    "message": f"Image alt text '{alt}' is too short (less than 3 characters). Alt text should be descriptive.",
                    "element": str(img)[:150],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "1.1.1 Non-text Content",
                    "beforeCode": f"<img src=\"{src}\" alt=\"{alt}\" />",
                    "afterCode": f"<img src=\"{src}\" alt=\"Descriptive text about what the image shows and its purpose\" />",
                    "recommendation": "Provide meaningful alt text that describes the image content. If the image is decorative, use alt=\"\" instead."
                })
        
        # 2. Low color contrast - Enhanced with actual color values and context
        checked_elements = set()
        text_elements = soup.find_all(['p', 'span', 'div', 'a', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label', 'li'])
        for elem in text_elements[:80]:
            if not elem.get_text(strip=True) or id(elem) in checked_elements:
                continue
            style = elem.get('style', '')
            if not style:
                continue
            # Extract hex colors (support 3 and 6 digit)
            color_match = re.search(r'color:\s*#?([0-9a-fA-F]{3,6})', style, re.I)
            bg_match = re.search(r'background(?:-color)?:\s*#?([0-9a-fA-F]{3,6})', style, re.I)
            if color_match and bg_match:
                color_hex = color_match.group(1)
                bg_hex = bg_match.group(1)
                # Normalize 3-digit to 6-digit
                if len(color_hex) == 3:
                    color_hex = ''.join([c*2 for c in color_hex])
                if len(bg_hex) == 3:
                    bg_hex = ''.join([c*2 for c in bg_hex])
                if len(color_hex) == 6 and len(bg_hex) == 6:
                    contrast = calculate_contrast_ratio(f"#{color_hex}", f"#{bg_hex}")
                    is_large = elem.name in ['h1', 'h2', 'h3', 'button'] or (elem.get('style', '').find('font-size') != -1 and any(x in elem.get('style', '') for x in ['18px', '1.2em', 'large']))
                    min_contrast = 3.0 if is_large else 4.5
                    if contrast < min_contrast:
                        checked_elements.add(id(elem))
                        severity = "critical" if contrast < 2.5 else "high" if contrast < 3.5 else "medium"
                        selector = generate_selector(elem)
                        text_sample = elem.get_text(strip=True)[:30] + ('...' if len(elem.get_text(strip=True)) > 30 else '')
                        issues.append({
                            "id": f"contrast-{len(issues)}",
                            "type": "Low Color Contrast",
                            "severity": severity,
                            "category": "contrast",
                            "message": f"{'Large' if is_large else 'Normal'} text contrast ratio {contrast:.2f}:1 is below WCAG AA standard ({min_contrast}:1). Text color: #{color_hex.upper()}, Background: #{bg_hex.upper()}. Sample text: '{text_sample}'",
                            "element": str(elem)[:150],
                            "selector": selector,
                            "wcagLevel": "AA",
                            "wcagCriteria": "1.4.3 Contrast (Minimum)",
                            "beforeCode": f"<{elem.name} style=\"color: #{color_hex.upper()}; background: #{bg_hex.upper()};\">{text_sample}</{elem.name}>",
                            "afterCode": f"<{elem.name} style=\"color: #212529; background: #ffffff;\">{text_sample}</{elem.name}>\n<!-- Or use a contrast checker to find accessible color combinations -->",
                            "recommendation": f"Increase contrast to at least {min_contrast}:1. Current: {contrast:.2f}:1. Use tools like WebAIM Contrast Checker. For dark backgrounds, use light text (#FFFFFF, #F0F0F0). For light backgrounds, use dark text (#212529, #000000)."
                        })
        
        # 3. Improper heading structure - Enhanced with context
        headings = soup.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
        if headings:
            prev_level = 0
            prev_heading_text = None
            for heading in headings:
                level = int(heading.name[1])
                heading_text = heading.get_text(strip=True)[:50]
                selector = generate_selector(heading)
                
                if prev_level > 0 and level > prev_level + 1:
                    issues.append({
                        "id": f"heading-{len(issues)}",
                        "type": "Improper Heading Structure",
                        "severity": "medium",
                        "category": "structure",
                        "message": f"Heading structure violation: Jumped from h{prev_level} ('{prev_heading_text}') to h{level} ('{heading_text}'). Missing h{prev_level + 1} level.",
                        "element": str(heading)[:150],
                        "selector": selector,
                        "wcagLevel": "A",
                        "wcagCriteria": "1.3.1 Info and Relationships",
                        "beforeCode": f"<h{prev_level}>{prev_heading_text or 'Previous Section'}</h{prev_level}>\n<h{level}>{heading_text}</h{level}>",
                        "afterCode": f"<h{prev_level}>{prev_heading_text or 'Previous Section'}</h{prev_level}>\n<h{prev_level + 1}>{heading_text}</h{prev_level + 1}>",
                        "recommendation": f"Use h{prev_level + 1} instead of h{level} to maintain proper document structure. Screen readers use heading levels to navigate. Structure should be: h1 → h2 → h3, not h1 → h3."
                    })
                elif prev_level == 0 and level > 1:
                    issues.append({
                        "id": f"heading-start-{len(issues)}",
                        "type": "Document Starts Without H1",
                        "severity": "medium",
                        "category": "structure",
                        "message": f"Document starts with h{level} ('{heading_text}') instead of h1. First heading should be h1.",
                        "element": str(heading)[:150],
                        "selector": selector,
                        "wcagLevel": "A",
                        "wcagCriteria": "1.3.1 Info and Relationships",
                        "beforeCode": f"<body>\n  <h{level}>{heading_text}</h{level}>\n</body>",
                        "afterCode": f"<body>\n  <h1>{heading_text}</h1>\n</body>",
                        "recommendation": "Start your document with an h1 that describes the main page purpose. Use h2-h6 for subsections."
                    })
                prev_level = level
                prev_heading_text = heading_text
        
        # 4. Missing form labels - Enhanced with specific input details
        inputs = soup.find_all(['input', 'textarea', 'select'])
        for inp in inputs:
            inp_type = inp.get('type', 'text')
            if inp_type in ['hidden', 'submit', 'button', 'reset', 'image']:
                continue
            inp_id = inp.get('id')
            inp_name = inp.get('name', '')
            placeholder = inp.get('placeholder', '')
            label = soup.find('label', {'for': inp_id}) if inp_id else None
            # Check if input is wrapped in label
            if not label and inp.parent and inp.parent.name == 'label':
                label = inp.parent
            aria_label = inp.get('aria-label') or inp.get('aria-labelledby')
            selector = generate_selector(inp)
            
            if not label and not aria_label:
                field_name = inp_name or placeholder or inp_id or 'field'
                issues.append({
                    "id": f"label-{len(issues)}",
                    "type": "Missing Form Label",
                    "severity": "high",
                    "category": "forms",
                    "message": f"Form {inp_type} input '{field_name}' missing accessible label. Screen readers cannot identify this field's purpose.",
                    "element": str(inp)[:150],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "1.3.1 Info and Relationships, 3.3.2 Labels or Instructions",
                    "beforeCode": f"<input type=\"{inp_type}\" id=\"{inp_id or 'field'}\" name=\"{inp_name}\" placeholder=\"{placeholder}\" />",
                    "afterCode": f"<label for=\"{inp_id or 'field'}\">Email Address</label>\n<input type=\"{inp_type}\" id=\"{inp_id or 'field'}\" name=\"{inp_name}\" />\n<!-- Note: Placeholder is not a substitute for labels -->",
                    "recommendation": f"Add a <label> element with 'for' attribute matching the input's 'id', or wrap the input in a <label>. Placeholder text is not accessible to screen readers. Example: <label for=\"{inp_id or 'field'}\">Field Name</label>"
                })
            elif placeholder and not label and not aria_label:
                # Using placeholder as label is a common mistake
                issues.append({
                    "id": f"placeholder-label-{len(issues)}",
                    "type": "Using Placeholder as Label",
                    "severity": "high",
                    "category": "forms",
                    "message": f"Input '{inp_name or inp_id}' uses placeholder '{placeholder}' instead of a proper label. Placeholders disappear when users type and aren't accessible to screen readers.",
                    "element": str(inp)[:150],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "3.3.2 Labels or Instructions",
                    "beforeCode": f"<input type=\"{inp_type}\" placeholder=\"{placeholder}\" />",
                    "afterCode": f"<label for=\"field\">{placeholder}</label>\n<input type=\"{inp_type}\" id=\"field\" />",
                    "recommendation": "Use a <label> element instead of placeholder. Placeholders should only provide hints, not replace labels."
                })
        
        # 5. Missing link text - Enhanced with href context
        links = soup.find_all('a', href=True)
        for link in links[:100]:  # Limit to prevent too many issues
            text = link.get_text(strip=True)
            href = link.get('href', '')
            aria_label = link.get('aria-label') or link.get('aria-labelledby')
            has_img = link.find('img')
            selector = generate_selector(link)
            
            if not text and not aria_label and not has_img:
                issues.append({
                    "id": f"link-{len(issues)}",
                    "type": "Link Without Accessible Name",
                    "severity": "high" if not href.startswith('#') else "medium",
                    "category": "navigation",
                    "message": f"Link to '{href[:50]}{'...' if len(href) > 50 else ''}' has no accessible text. Screen readers will announce only the URL, making it unclear where the link goes.",
                    "element": str(link)[:150],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "2.4.4 Link Purpose (In Context)",
                    "beforeCode": f"<a href=\"{href}\"></a>",
                    "afterCode": f"<a href=\"{href}\">Learn more about accessibility</a>\n<!-- Or use: <a href=\"{href}\" aria-label=\"Descriptive link purpose\"></a> -->",
                    "recommendation": f"Add descriptive text between <a> tags or use aria-label. Avoid generic text like 'click here' or 'read more'. Be specific: 'Read our privacy policy' instead of 'click here'."
                })
            elif text and text.lower() in ['click here', 'read more', 'here', 'link', 'more', 'continue']:
                issues.append({
                    "id": f"link-generic-{len(issues)}",
                    "type": "Generic Link Text",
                    "severity": "medium",
                    "category": "navigation",
                    "message": f"Link uses generic text '{text}' which doesn't describe the link purpose. Screen reader users may not understand where this link goes.",
                    "element": str(link)[:150],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "2.4.4 Link Purpose (In Context)",
                    "beforeCode": f"<a href=\"{href}\">{text}</a>",
                    "afterCode": f"<a href=\"{href}\">Read our accessibility guidelines</a>",
                    "recommendation": "Use descriptive link text that explains the destination or action. The link text should make sense when read out of context."
                })
        
        # 6. Missing page title - Enhanced
        title_tag = soup.find('title')
        current_title = title_tag.get_text(strip=True) if title_tag else None
        if not title_tag or not current_title:
            issues.append({
                "id": f"title-{len(issues)}",
                "type": "Missing or Empty Page Title",
                "severity": "critical",
                "category": "structure",
                "message": "Page is missing a <title> tag or the title is empty. Browser tabs will show 'Untitled' and screen readers cannot identify the page.",
                "element": "<head>...</head>",
                "selector": "head > title",
                "wcagLevel": "A",
                "wcagCriteria": "2.4.2 Page Titled",
                "beforeCode": "<head></head>\n<!-- Missing title -->",
                "afterCode": "<head>\n  <title>Home - Company Name</title>\n</head>",
                "recommendation": "Add a descriptive <title> tag (50-60 characters recommended). Include page name and site name: '<title>Contact Us - Your Site Name</title>'. This appears in browser tabs and search results."
            })
        elif len(current_title) > 60:
            issues.append({
                "id": f"title-long-{len(issues)}",
                "type": "Page Title Too Long",
                "severity": "low",
                "category": "structure",
                "message": f"Page title '{current_title[:50]}...' is {len(current_title)} characters. Recommended: 50-60 characters for optimal display in browser tabs.",
                "element": f"<title>{current_title}</title>",
                "selector": "head > title",
                "wcagLevel": "Best Practice",
                "wcagCriteria": "2.4.2 Page Titled",
                "beforeCode": f"<title>{current_title}</title>",
                "afterCode": f"<title>{current_title[:55]}...</title>",
                "recommendation": "Keep titles concise (50-60 chars) so they display fully in browser tabs. Put most important info first."
            })
        
        # 7. Missing lang attribute - Enhanced
        html_tag = soup.find('html')
        current_lang = html_tag.get('lang') if html_tag else None
        if not html_tag or not current_lang:
            issues.append({
                "id": f"lang-{len(issues)}",
                "type": "Missing Language Declaration",
                "severity": "critical",
                "category": "structure",
                "message": "HTML element is missing the lang attribute. Screen readers cannot determine the page language, causing pronunciation issues.",
                "element": str(html_tag)[:100] if html_tag else "<html>",
                "selector": "html",
                "wcagLevel": "A",
                "wcagCriteria": "3.1.1 Language of Page",
                "beforeCode": "<html>",
                "afterCode": "<html lang=\"en\">\n<!-- Use ISO 639-1 codes: en, es, fr, de, etc. -->",
                "recommendation": "Add lang attribute to <html> element. Use ISO 639-1 language codes: 'en' for English, 'es' for Spanish, 'fr' for French. For multi-language pages, set lang on specific elements."
            })
        
        # 8. Missing H1 heading
        h1_tags = soup.find_all('h1')
        if not h1_tags:
            issues.append({
                "id": f"h1-{len(issues)}",
                "type": "Missing H1 Heading",
                "severity": "medium",
                "category": "structure",
                "message": "Page is missing an H1 heading which is important for page structure and screen readers",
                "element": "<body>...</body>",
                "selector": "body",
                "wcagLevel": "AA",
                "wcagCriteria": "2.4.6 Headings and Labels",
                "beforeCode": "<body><div>Content</div></body>",
                "afterCode": "<body><h1>Page Title</h1><div>Content</div></body>",
                "recommendation": "Add a single H1 heading that describes the main purpose of the page."
            })
        elif len(h1_tags) > 1:
            issues.append({
                "id": f"h1-multiple-{len(issues)}",
                "type": "Multiple H1 Headings",
                "severity": "low",
                "category": "structure",
                "message": f"Page has {len(h1_tags)} H1 headings. Best practice is to have only one H1 per page.",
                "element": f"Found {len(h1_tags)} H1 elements",
                "selector": "h1",
                "wcagLevel": "Best Practice",
                "wcagCriteria": "2.4.6 Headings and Labels",
                "beforeCode": "<h1>First</h1><h1>Second</h1>",
                "afterCode": "<h1>Main Title</h1><h2>Section Title</h2>",
                "recommendation": "Use a single H1 for the main page title, then use H2-H6 for subsections."
            })
        
        # 9. Empty headings - Enhanced
        for heading in headings:
            text = heading.get_text(strip=True)
            if not text:
                selector = generate_selector(heading)
                issues.append({
                    "id": f"empty-heading-{len(issues)}",
                    "type": "Empty Heading",
                    "severity": "medium",
                    "category": "structure",
                    "message": f"{heading.name.upper()} heading is empty. Screen readers will announce the heading level but no content, confusing users about page structure.",
                    "element": str(heading)[:150],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "1.3.1 Info and Relationships",
                    "beforeCode": f"<{heading.name}></{heading.name}>",
                    "afterCode": f"<{heading.name}>Descriptive Heading Text</{heading.name}>",
                    "recommendation": "Headings should contain descriptive text to help users understand page structure. Remove empty headings or add meaningful content."
                })
        
        # 10. Buttons without accessible names - Enhanced (consolidated with icon button check)
        buttons = soup.find_all(['button', 'input'])
        for btn in buttons:
            btn_type = btn.get('type', 'button' if btn.name == 'button' else '')
            if btn_type not in ['button', 'submit', 'reset'] and btn.name != 'button':
                continue
                
            text = btn.get_text(strip=True)
            aria_label = btn.get('aria-label') or btn.get('aria-labelledby')
            title = btn.get('title')
            has_icon = btn.find(['svg', 'i', 'span', 'img', 'use']) or any(cls in ' '.join(btn.get('class', [])).lower() for cls in ['icon', 'fa-', 'glyphicon'])
            selector = generate_selector(btn)
            btn_id = btn.get('id', '')
            btn_class = ' '.join(btn.get('class', [])) if btn.get('class') else ''
            
            # Check if button has no accessible name
            if not text and not aria_label and not title:
                # Determine if it's an icon button
                if has_icon:
                    # Try to infer button purpose from class names
                    inferred_action = "close" if any(x in btn_class.lower() for x in ['close', 'dismiss', 'cancel']) else \
                                     "menu" if any(x in btn_class.lower() for x in ['menu', 'nav', 'hamburger']) else \
                                     "search" if any(x in btn_class.lower() for x in ['search', 'find']) else "action"
                    issues.append({
                        "id": f"icon-button-{len(issues)}",
                        "type": "Icon Button Without Accessible Name",
                        "severity": "high",
                        "category": "forms",
                        "message": f"Icon-only button has no accessible name. Screen readers will announce 'button' with no description. This appears to be a {inferred_action} button based on context.",
                        "element": str(btn)[:150],
                        "selector": selector,
                        "wcagLevel": "A",
                        "wcagCriteria": "4.1.2 Name, Role, Value",
                        "beforeCode": f"<{btn.name} class=\"{btn_class}\">\n  <svg>...</svg>\n</{btn.name}>",
                        "afterCode": f"<{btn.name} class=\"{btn_class}\" aria-label=\"{inferred_action.capitalize()} dialog\">\n  <svg aria-hidden=\"true\">...</svg>\n</{btn.name}>",
                        "recommendation": f"Add aria-label describing the button's function. Example: aria-label=\"{inferred_action.capitalize()} menu\". Also add aria-hidden=\"true\" to the icon SVG to prevent double announcement."
                    })
                else:
                    issues.append({
                        "id": f"button-{len(issues)}",
                        "type": "Button Without Accessible Name",
                        "severity": "critical",
                        "category": "forms",
                        "message": f"{btn_type.capitalize()} button has no accessible name. Screen readers will announce 'button' with no description of its function.",
                        "element": str(btn)[:150],
                        "selector": selector,
                        "wcagLevel": "A",
                        "wcagCriteria": "4.1.2 Name, Role, Value",
                        "beforeCode": f"<{btn.name} type=\"{btn_type}\"{' id=\"' + btn_id + '\"' if btn_id else ''}{' class=\"' + btn_class + '\"' if btn_class else ''}></{btn.name}>",
                        "afterCode": f"<{btn.name} type=\"{btn_type}\"{' id=\"' + btn_id + '\"' if btn_id else ''}{' class=\"' + btn_class + '\"' if btn_class else ''}>Submit Form</{btn.name}>\n<!-- Or: <button aria-label=\"Submit the contact form\"></button> -->",
                        "recommendation": f"Add visible text between <{btn.name}> tags, or use aria-label for icon-only buttons. Example: <{btn.name} aria-label=\"Close dialog\">×</{btn.name}>"
                    })
        
        # 12. Tables without headers - Enhanced
        tables = soup.find_all('table')
        for table in tables:
            headers = table.find_all(['th', 'thead'])
            rows = table.find_all('tr')
            selector = generate_selector(table)
            table_id = table.get('id', '')
            
            if not headers and len(rows) > 0:
                first_row_cells = rows[0].find_all(['td', 'th'])
                cell_count = len(first_row_cells)
                issues.append({
                    "id": f"table-{len(issues)}",
                    "type": "Table Missing Headers",
                    "severity": "high",
                    "category": "structure",
                    "message": f"Table with {len(rows)} rows and {cell_count} columns is missing header cells. Screen readers cannot identify what each column represents.",
                    "element": str(table)[:200],
                    "selector": selector,
                    "wcagLevel": "A",
                    "wcagCriteria": "1.3.1 Info and Relationships",
                    "beforeCode": f"<table{(' id=\"' + table_id + '\"') if table_id else ''}>\n  <tr>\n    <td>Name</td>\n    <td>Email</td>\n  </tr>\n  <tr>\n    <td>John</td>\n    <td>john@example.com</td>\n  </tr>\n</table>",
                    "afterCode": f"<table{(' id=\"' + table_id + '\"') if table_id else ''}>\n  <thead>\n    <tr>\n      <th>Name</th>\n      <th>Email</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>John</td>\n      <td>john@example.com</td>\n    </tr>\n  </tbody>\n</table>",
                    "recommendation": f"Convert the first row's <td> elements to <th> and wrap them in <thead>. Use <tbody> for data rows. This allows screen readers to announce headers when reading cells."
                })
        
        # 13. Missing skip links (check if page has navigation and main content)
        nav_elements = soup.find_all(['header', 'nav', 'main', 'article', 'section'])
        nav_count = len(nav_elements)
        skip_links = soup.find_all('a', href=lambda x: x and x.startswith('#') and ('skip' in (x.lower() or '') or 'main' in (x.lower() or '') or 'content' in (x.lower() or '')))
        has_skip = len(skip_links) > 0
        
        if not has_skip and nav_count > 2:
            issues.append({
                "id": f"skip-{len(issues)}",
                "type": "Missing Skip Navigation Link",
                "severity": "medium",
                "category": "navigation",
                "message": f"Page has {nav_count} navigation/landmark elements but no skip link. Keyboard users must tab through all navigation to reach main content.",
                "element": "<body>...</body>",
                "selector": "body",
                "wcagLevel": "A",
                "wcagCriteria": "2.4.1 Bypass Blocks",
                "beforeCode": "<body>\n  <header>...</header>\n  <nav>...</nav>\n  <main>...</main>\n</body>",
                "afterCode": "<body>\n  <a href=\"#main-content\" class=\"skip-link\">Skip to main content</a>\n  <header>...</header>\n  <nav>...</nav>\n  <main id=\"main-content\">...</main>\n</body>",
                "recommendation": "Add a skip link as the first focusable element on the page. Style it to be visible on focus. This allows keyboard users to bypass repetitive navigation and jump directly to main content."
            })
        
        # 14. Missing main landmark
        main_tag = soup.find('main')
        if not main_tag:
            # Only flag if page has substantial content (more than just a few divs)
            content_elements = soup.find_all(['article', 'section', 'div'])
            if len(content_elements) > 3:
                issues.append({
                    "id": f"main-{len(issues)}",
                    "type": "Missing Main Landmark",
                    "severity": "low",
                    "category": "structure",
                    "message": "Page is missing a <main> landmark element. Screen reader users cannot quickly navigate to the primary content area.",
                    "element": "<body>...</body>",
                    "selector": "body",
                    "wcagLevel": "Best Practice",
                    "wcagCriteria": "1.3.1 Info and Relationships",
                    "beforeCode": "<body>\n  <header>...</header>\n  <div>Main content here</div>\n  <footer>...</footer>\n</body>",
                    "afterCode": "<body>\n  <header>...</header>\n  <main>\n    Main content here\n  </main>\n  <footer>...</footer>\n</body>",
                    "recommendation": "Wrap the primary content in a <main> element. This creates a landmark that screen reader users can navigate to directly. There should be only one <main> per page."
                })
        
        # 15. Duplicate IDs - Enhanced with element context
        all_ids = {}
        for elem in soup.find_all(id=True):
            elem_id = elem.get('id')
            if elem_id in all_ids:
                first_occurrence = all_ids[elem_id]
                selector = generate_selector(elem)
                issues.append({
                    "id": f"duplicate-id-{len(issues)}",
                    "type": "Duplicate ID Attribute",
                    "severity": "critical",
                    "category": "other",
                    "message": f"ID '{elem_id}' is used multiple times on the page. First occurrence: <{first_occurrence['tag']}>, second: <{elem.name}>. IDs must be unique for proper functionality.",
                    "element": str(elem)[:150],
                    "selector": f"#{elem_id}",
                    "wcagLevel": "A",
                    "wcagCriteria": "4.1.1 Parsing",
                    "beforeCode": f"<{first_occurrence['tag']} id=\"{elem_id}\">First element</{first_occurrence['tag']}>\n<{elem.name} id=\"{elem_id}\">Second element</{elem.name}>",
                    "afterCode": f"<{first_occurrence['tag']} id=\"{elem_id}\">First element</{first_occurrence['tag']}>\n<{elem.name} id=\"{elem_id}-section\">Second element</{elem.name}>",
                    "recommendation": f"IDs must be unique. Change the second occurrence of '{elem_id}' to a unique value like '{elem_id}-section' or '{elem_id}-2'. This affects JavaScript, CSS selectors, and form label associations."
                })
            else:
                all_ids[elem_id] = {'tag': elem.name, 'element': str(elem)[:50]}
        
        # 16. Required fields without indicators
        for inp in inputs:
            if inp.get('required') and inp.get('type') not in ['hidden', 'submit', 'button', 'reset']:
                inp_id = inp.get('id')
                label = soup.find('label', {'for': inp_id}) if inp_id else None
                if not label and inp.parent and inp.parent.name == 'label':
                    label = inp.parent
                label_text = label.get_text(strip=True) if label else ''
                aria_required = inp.get('aria-required')
                selector = generate_selector(inp)
                field_name = inp.get('name') or inp_id or 'field'
                
                if not aria_required and 'required' not in label_text.lower() and '*' not in label_text and 'required' not in (inp.get('placeholder', '') or '').lower():
                    issues.append({
                        "id": f"required-{len(issues)}",
                        "type": "Required Field Without Indicator",
                        "severity": "medium",
                        "category": "forms",
                        "message": f"Required form field '{field_name}' missing visual or programmatic indicator. Users may not know this field is mandatory.",
                        "element": str(inp)[:150],
                        "selector": selector,
                        "wcagLevel": "A",
                        "wcagCriteria": "3.3.2 Labels or Instructions",
                        "beforeCode": f"<label for=\"{inp_id or 'field'}\">Name</label>\n<input type=\"{inp.get('type', 'text')}\" id=\"{inp_id or 'field'}\" required />",
                        "afterCode": f"<label for=\"{inp_id or 'field'}\">Name <span aria-label=\"required\">*</span></label>\n<input type=\"{inp.get('type', 'text')}\" id=\"{inp_id or 'field'}\" required aria-required=\"true\" />",
                        "recommendation": "Indicate required fields both visually (e.g., asterisk *) and programmatically (aria-required=\"true\"). This helps all users understand which fields are mandatory."
                    })
        
        # 17. ARIA misuse - aria-hidden on focusable elements
        interactive_elements = soup.find_all(['a', 'button', 'input', 'select', 'textarea'])
        for elem in interactive_elements[:50]:  # Limit check
            if elem.get('aria-hidden') == 'true':
                # Check if element is focusable (has tabindex >= 0 or is naturally focusable)
                tabindex = elem.get('tabindex')
                is_focusable = tabindex is None or (tabindex and int(tabindex) >= 0) if tabindex else True
                if is_focusable:
                    selector = generate_selector(elem)
                    issues.append({
                        "id": f"aria-hidden-{len(issues)}",
                        "type": "ARIA Hidden on Focusable Element",
                        "severity": "critical",
                        "category": "other",
                        "message": f"Focusable {elem.name} element has aria-hidden=\"true\" which hides it from screen readers but it's still keyboard accessible. This creates confusion for assistive technology users.",
                        "element": str(elem)[:150],
                        "selector": selector,
                        "wcagLevel": "A",
                        "wcagCriteria": "4.1.2 Name, Role, Value",
                        "beforeCode": f"<{elem.name} aria-hidden=\"true\">{elem.name.capitalize()}</{elem.name}>",
                        "afterCode": f"<{elem.name} aria-hidden=\"true\" tabindex=\"-1\">{elem.name.capitalize()}</{elem.name}>\n<!-- Or remove aria-hidden if element should be accessible -->",
                        "recommendation": "If an element is aria-hidden, it should also have tabindex=\"-1\" to prevent keyboard focus. Alternatively, remove aria-hidden if the element should be accessible to screen readers."
                    })
        
        # 18. Images with redundant alt text (same as filename)
        for img in images:
            alt_text = img.get('alt', '')
            src = img.get('src', '') or img.get('data-src', '')
            if alt_text and src and len(alt_text) > 3:
                filename = src.split('/')[-1].split('.')[0].replace('-', ' ').replace('_', ' ').strip()
                # Check if alt text matches filename (case-insensitive, ignoring spaces)
                if filename and alt_text.lower().strip() == filename.lower():
                    selector = generate_selector(img)
                    issues.append({
                        "id": f"img-redundant-{len(issues)}",
                        "type": "Redundant Alt Text",
                        "severity": "low",
                        "category": "images",
                        "message": f"Image alt text '{alt_text}' appears to be the filename. Alt text should describe the image content, not repeat technical file information.",
                        "element": str(img)[:150],
                        "selector": selector,
                        "wcagLevel": "Best Practice",
                        "wcagCriteria": "1.1.1 Non-text Content",
                        "beforeCode": f"<img src=\"{src}\" alt=\"{alt_text}\" />",
                        "afterCode": f"<img src=\"{src}\" alt=\"Descriptive text about what the image shows and its purpose in context\" />",
                        "recommendation": "Alt text should describe the image content and purpose, not repeat the filename. Example: Instead of 'photo-123', use 'Team members collaborating in a meeting room'."
                    })
        
        # Calculate compliance score with bonuses for good practices
        severity_counts = {s: sum(1 for i in issues if i['severity'] == s) for s in ['critical', 'high', 'medium', 'low']}
        
        # Base score: 100 - penalties (critical*12, high*6, medium*2, low*1)
        base = 100 - (severity_counts['critical'] * 12 + severity_counts['high'] * 6 + severity_counts['medium'] * 2 + severity_counts['low'] * 1)
        
        # Bonuses: +10 no critical, +5 no high, +3 no medium (max 100)
        bonus = (10 if severity_counts['critical'] == 0 else 0) + (5 if severity_counts['high'] == 0 else 0) + (3 if severity_counts['medium'] == 0 else 0)
        
        score = max(0, min(100, base + bonus))
        
        return {
            "url": scan_url,
            "timestamp": datetime.utcnow().isoformat(),
            "totalIssues": len(issues),
            "issuesBySeverity": severity_counts,
            "issuesByCategory": {
                cat: sum(1 for i in issues if i['category'] == cat) 
                for cat in ['images', 'contrast', 'structure', 'forms', 'navigation', 'other']
            },
            "issues": issues,
            "score": score
        }
    except requests.exceptions.RequestException as e:
        raise HTTPException(500, f"Failed to fetch website: {str(e)}")
    except Exception as e:
        raise HTTPException(500, f"Scan failed: {str(e)}")

@app.post("/scan")
async def scan_website_endpoint(data: ScanRequest):
    """Scan a website for WCAG 2.1 compliance issues"""
    # Support both URL-based and HTML content-based scanning (for localhost)
    if data.html_content:
        result = scan_website(html_content=data.html_content, source_url=data.source_url or data.url)
    else:
        if not data.url:
            raise HTTPException(400, "Either url or html_content must be provided")
        result = scan_website(url=data.url)
    
    # Save scan to history if user_id provided
    if data.user_id:
        scan_record = {
            "user_id": ObjectId(data.user_id),
            "url": data.url,
            "timestamp": result["timestamp"],
            "total_issues": result["totalIssues"],
            "score": result["score"],
            "result": result
        }
        db.scans.insert_one(scan_record)
    
    return result

@app.get("/user/{user_id}/scans")
async def get_scan_history(user_id: str):
    """Get scan history for a user"""
    scans = list(db.scans.find({"user_id": ObjectId(user_id)}).sort("timestamp", -1))
    result = []
    for scan in scans:
        scan_data = {
            "id": str(scan["_id"]),
            "url": scan["url"],
            "timestamp": scan["timestamp"],
            "totalIssues": scan.get("total_issues", 0),
            "score": scan.get("score", 0)
        }
        # Include full result if available
        if "result" in scan:
            result_data = scan["result"]
            scan_data.update({
                "issuesBySeverity": result_data.get("issuesBySeverity", {}),
                "issuesByCategory": result_data.get("issuesByCategory", {}),
                "issues": result_data.get("issues", [])
            })
        result.append(scan_data)
    return {"scans": result}

@app.options("/scan/export-pdf")
async def export_pdf_options():
    """Handle CORS preflight for PDF export"""
    return Response(
        content="",
        headers={
            "Access-Control-Allow-Origin": "http://localhost:5173",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type"
        }
    )

def escape_html_for_pdf(text: str) -> str:
    """Escape HTML characters for ReportLab Paragraph"""
    if not text:
        return ""
    return str(text).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

@app.post("/scan/export-pdf")
async def export_pdf(request: PDFExportRequest):
    """Export scan results as PDF"""
    cors_headers = {
        "Access-Control-Allow-Origin": "http://localhost:5173",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
    }
    
    try:
        scanResult = request.scanResult
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter)
        styles = getSampleStyleSheet()
        story = []
        
        # Title
        title_style = ParagraphStyle('CustomTitle', parent=styles['Heading1'], fontSize=24, textColor=colors.HexColor('#1a1a1a'), spaceAfter=30)
        story.append(Paragraph("Accessibility Scan Report", title_style))
        story.append(Paragraph(f"URL: {scanResult.get('url', 'N/A')}", styles['Normal']))
        story.append(Paragraph(f"Date: {scanResult.get('timestamp', 'N/A')}", styles['Normal']))
        story.append(Spacer(1, 0.3*inch))
        
        # Summary
        story.append(Paragraph(f"<b>Compliance Score: {scanResult.get('score', 0)}%</b>", styles['Heading2']))
        story.append(Paragraph(f"Total Issues: {scanResult.get('totalIssues', 0)}", styles['Normal']))
        story.append(Spacer(1, 0.2*inch))
        
        # Issues by Severity
        severity_data = [['Severity', 'Count']]
        for sev, count in scanResult.get('issuesBySeverity', {}).items():
            severity_data.append([sev.capitalize(), str(count)])
        if len(severity_data) > 1:
            severity_table = Table(severity_data)
            severity_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 12),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            story.append(severity_table)
            story.append(Spacer(1, 0.2*inch))
        
        # Issues by Category
        category_labels = {'images': 'Images & Media', 'contrast': 'Color & Contrast', 'structure': 'Structure & Headings', 'forms': 'Forms & Labels', 'navigation': 'Navigation & Links', 'other': 'Other Issues'}
        category_data = [['Category', 'Count']]
        for cat, count in scanResult.get('issuesByCategory', {}).items():
            if count > 0:
                category_data.append([category_labels.get(cat, cat.replace('_', ' ').title()), str(count)])
        if len(category_data) > 1:
            category_table = Table(category_data)
            category_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 12),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            story.append(Paragraph("<b>Issues by Category</b>", styles['Heading2']))
            story.append(category_table)
            story.append(Spacer(1, 0.3*inch))
        
        # Issues
        story.append(Paragraph("<b>Detected Issues</b>", styles['Heading2']))
        for issue in scanResult.get('issues', []):
            issue_type = escape_html_for_pdf(issue.get('type', 'Unknown'))
            issue_severity = escape_html_for_pdf(issue.get('severity', 'unknown')).upper()
            issue_message = escape_html_for_pdf(issue.get('message', 'No description'))
            issue_wcag = escape_html_for_pdf(issue.get('wcagCriteria', 'N/A'))
            issue_level = escape_html_for_pdf(issue.get('wcagLevel', 'N/A'))
            issue_recommendation = escape_html_for_pdf(issue.get('recommendation', 'No recommendation provided'))
            
            story.append(Paragraph(f"<b>{issue_type}</b> - {issue_severity}", styles['Heading3']))
            story.append(Paragraph(issue_message, styles['Normal']))
            story.append(Paragraph(f"WCAG: {issue_wcag} ({issue_level})", styles['Normal']))
            story.append(Paragraph(issue_recommendation, styles['Normal']))
            story.append(Spacer(1, 0.2*inch))
        
        doc.build(story)
        buffer.seek(0)
        return Response(
            content=buffer.getvalue(), 
            media_type="application/pdf", 
            headers={**cors_headers, "Content-Disposition": "attachment; filename=accessibility-report.pdf"}
        )
    except KeyError as e:
        return Response(
            content=f"Missing required field: {str(e)}".encode(),
            status_code=400,
            media_type="text/plain",
            headers=cors_headers
        )
    except Exception as e:
        import traceback
        error_msg = f"PDF generation failed: {str(e)}"
        return Response(
            content=error_msg.encode(),
            status_code=500,
            media_type="text/plain",
            headers=cors_headers
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
