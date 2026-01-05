"""
M3: Scanner & Reports Module
Combines WCAG scanning functionality with report generation and history
"""
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pymongo import MongoClient
from bson import ObjectId
from typing import Optional, Dict, Any
from pydantic import BaseModel
from bs4 import BeautifulSoup
import requests
import re
from datetime import datetime
from io import BytesIO
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors

# This will be injected from main.py
db = None

def init_scanner_module(database):
    """Initialize the scanner module with database connection"""
    global db
    db = database

router = APIRouter(prefix="/scan", tags=["Scanner & Reports"])

# Models
class ScanRequest(BaseModel):
    url: Optional[str] = None
    html_content: Optional[str] = None
    source_url: Optional[str] = None
    user_id: Optional[str] = None

class PDFExportRequest(BaseModel):
    scanResult: Dict[str, Any]

# Scanner Functions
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
    if elem.get('id'):
        return f"#{elem.get('id')}"
    
    parts = [elem.name]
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

def create_issue(issue_id: str, issue_type: str, severity: str, category: str, 
                 message: str, element: str, selector: str, wcag_level: str, 
                 wcag_criteria: str, before_code: str, after_code: str, 
                 recommendation: str) -> Dict[str, Any]:
    """Helper to create issue objects"""
    return {
        "id": issue_id,
        "type": issue_type,
        "severity": severity,
        "category": category,
        "message": message,
        "element": element,
        "selector": selector,
        "wcagLevel": wcag_level,
        "wcagCriteria": wcag_criteria,
        "beforeCode": before_code,
        "afterCode": after_code,
        "recommendation": recommendation
    }

def scan_website(url: str = None, html_content: str = None, source_url: str = None) -> Dict[str, Any]:
    """Professional WCAG 2.1 compliance scanner"""
    issues = []
    scan_url = url or source_url or "localhost"
    
    try:
        if html_content:
            soup = BeautifulSoup(html_content, 'html.parser')
        else:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
            response = requests.get(url, headers=headers, timeout=15, allow_redirects=True)
            response.raise_for_status()
            soup = BeautifulSoup(response.text, 'html.parser')
        
        # 1. Missing alt text on images
        images = soup.find_all('img')
        for img in images:
            if img.get('aria-hidden') == 'true' or img.get('role') == 'presentation':
                continue
            src = img.get('src', '') or img.get('data-src', '')
            alt = img.get('alt')
            
            if alt is None:
                is_decorative = any(x in src.lower() for x in ['icon', 'spacer', 'divider', 'bullet', 'arrow', 'decoration']) if src else False
                issues.append(create_issue(f"img-{len(issues)}", "Missing Alternative Text" if not is_decorative else "Decorative Image Missing Empty Alt", "medium" if is_decorative else "high", "images", f"Image at '{src[:60]}{'...' if len(src) > 60 else ''}' missing alt attribute. {'This appears to be decorative.' if is_decorative else 'Screen readers cannot describe this image to users.'}", str(img)[:150], generate_selector(img), "A", "1.1.1 Non-text Content", f"<img src=\"{src}\" />", f"<img src=\"{src}\" alt=\"{'' if is_decorative else 'Descriptive text'}\" />", f"{'Add alt=\"\" for decorative image.' if is_decorative else 'Add descriptive alt text.'}"))
            elif alt and len(alt.strip()) < 3:
                issues.append(create_issue(f"img-short-{len(issues)}", "Insufficient Alt Text", "medium", "images", f"Image alt text '{alt}' is too short.", str(img)[:150], generate_selector(img), "A", "1.1.1 Non-text Content", f"<img src=\"{src}\" alt=\"{alt}\" />", f"<img src=\"{src}\" alt=\"Descriptive text\" />", "Provide meaningful alt text."))
        
        # 2. Low color contrast
        checked_elements = set()
        text_elements = soup.find_all(['p', 'span', 'div', 'a', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label', 'li'])
        for elem in text_elements[:80]:
            if not elem.get_text(strip=True) or id(elem) in checked_elements:
                continue
            style = elem.get('style', '')
            if not style:
                continue
            
            color_match = re.search(r'color:\s*#?([0-9a-fA-F]{3,6})', style, re.I)
            bg_match = re.search(r'background(?:-color)?:\s*#?([0-9a-fA-F]{3,6})', style, re.I)
            
            if color_match and bg_match:
                color_hex = color_match.group(1)
                bg_hex = bg_match.group(1)
                
                if len(color_hex) == 3:
                    color_hex = ''.join([c*2 for c in color_hex])
                if len(bg_hex) == 3:
                    bg_hex = ''.join([c*2 for c in bg_hex])
                
                if len(color_hex) == 6 and len(bg_hex) == 6:
                    contrast = calculate_contrast_ratio(f"#{color_hex}", f"#{bg_hex}")
                    is_large = elem.name in ['h1', 'h2', 'h3', 'button'] or any(x in style for x in ['18px', '1.2em', 'large'])
                    min_contrast = 3.0 if is_large else 4.5
                    
                    if contrast < min_contrast:
                        checked_elements.add(id(elem))
                        severity = "critical" if contrast < 2.5 else "high" if contrast < 3.5 else "medium"
                        text_sample = elem.get_text(strip=True)[:30] + ('...' if len(elem.get_text(strip=True)) > 30 else '')
                        issues.append(create_issue(f"contrast-{len(issues)}", "Low Color Contrast", severity, "contrast", f"{'Large' if is_large else 'Normal'} text contrast {contrast:.2f}:1 below WCAG AA ({min_contrast}:1). Colors: #{color_hex.upper()}/#{bg_hex.upper()}. Text: '{text_sample}'", str(elem)[:150], generate_selector(elem), "AA", "1.4.3 Contrast (Minimum)", f"<{elem.name} style=\"color: #{color_hex.upper()}; background: #{bg_hex.upper()};\">{text_sample}</{elem.name}>", f"<{elem.name} style=\"color: #212529; background: #ffffff;\">{text_sample}</{elem.name}>", f"Increase contrast to at least {min_contrast}:1. Current: {contrast:.2f}:1."))
        
        # 3. Improper heading structure
        headings = soup.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
        if headings:
            prev_level = 0
            prev_heading_text = None
            for heading in headings:
                level = int(heading.name[1])
                heading_text = heading.get_text(strip=True)[:50]
                
                if prev_level > 0 and level > prev_level + 1:
                    issues.append(create_issue(f"heading-{len(issues)}", "Improper Heading Structure", "medium", "structure", f"Jumped from h{prev_level} to h{level}. Missing h{prev_level + 1}.", str(heading)[:150], generate_selector(heading), "A", "1.3.1 Info and Relationships", f"<h{prev_level}>{prev_heading_text}</h{prev_level}>\n<h{level}>{heading_text}</h{level}>", f"<h{prev_level}>{prev_heading_text}</h{prev_level}>\n<h{prev_level + 1}>{heading_text}</h{prev_level + 1}>", f"Use h{prev_level + 1} instead of h{level}."))
                elif prev_level == 0 and level > 1:
                    issues.append(create_issue(f"heading-start-{len(issues)}", "Document Starts Without H1", "medium", "structure", f"Document starts with h{level} instead of h1.", str(heading)[:150], generate_selector(heading), "A", "1.3.1 Info and Relationships", f"<h{level}>{heading_text}</h{level}>", f"<h1>{heading_text}</h1>", "Start with h1."))
                prev_level = level
                prev_heading_text = heading_text
        
        # 4. Missing form labels
        inputs = soup.find_all(['input', 'textarea', 'select'])
        for inp in inputs:
            inp_type = inp.get('type', 'text')
            if inp_type in ['hidden', 'submit', 'button', 'reset', 'image']:
                continue
            
            inp_id = inp.get('id')
            inp_name = inp.get('name', '')
            placeholder = inp.get('placeholder', '')
            label = soup.find('label', {'for': inp_id}) if inp_id else None
            if not label and inp.parent and inp.parent.name == 'label':
                label = inp.parent
            aria_label = inp.get('aria-label') or inp.get('aria-labelledby')
            
            if not label and not aria_label:
                field_name = inp_name or placeholder or inp_id or 'field'
                issues.append(create_issue(f"label-{len(issues)}", "Missing Form Label", "high", "forms", f"Form input '{field_name}' missing accessible label.", str(inp)[:150], generate_selector(inp), "A", "1.3.1 Info and Relationships, 3.3.2 Labels or Instructions", f"<input type=\"{inp_type}\" id=\"{inp_id or 'field'}\" />", f"<label for=\"{inp_id or 'field'}\">Field Name</label>\n<input type=\"{inp_type}\" id=\"{inp_id or 'field'}\" />", "Add a <label> element."))
            elif placeholder and not label and not aria_label:
                issues.append(create_issue(f"placeholder-label-{len(issues)}", "Using Placeholder as Label", "high", "forms", f"Input uses placeholder '{placeholder}' instead of label.", str(inp)[:150], generate_selector(inp), "A", "3.3.2 Labels or Instructions", f"<input placeholder=\"{placeholder}\" />", f"<label for=\"field\">{placeholder}</label>\n<input id=\"field\" />", "Use <label> instead of placeholder."))
        
        # 5. Missing link text
        links = soup.find_all('a', href=True)
        for link in links[:100]:
            text = link.get_text(strip=True)
            href = link.get('href', '')
            aria_label = link.get('aria-label') or link.get('aria-labelledby')
            has_img = link.find('img')
            
            if not text and not aria_label and not has_img:
                issues.append(create_issue(f"link-{len(issues)}", "Link Without Accessible Name", "high" if not href.startswith('#') else "medium", "navigation", f"Link to '{href[:50]}{'...' if len(href) > 50 else ''}' has no accessible text.", str(link)[:150], generate_selector(link), "A", "2.4.4 Link Purpose (In Context)", f"<a href=\"{href}\"></a>", f"<a href=\"{href}\">Descriptive link text</a>", "Add descriptive text or aria-label."))
            elif text and text.lower() in ['click here', 'read more', 'here', 'link', 'more', 'continue']:
                issues.append(create_issue(f"link-generic-{len(issues)}", "Generic Link Text", "medium", "navigation", f"Link uses generic text '{text}'.", str(link)[:150], generate_selector(link), "A", "2.4.4 Link Purpose (In Context)", f"<a href=\"{href}\">{text}</a>", f"<a href=\"{href}\">Descriptive text</a>", "Use descriptive link text."))
        
        # 6. Missing page title
        title_tag = soup.find('title')
        current_title = title_tag.get_text(strip=True) if title_tag else None
        if not title_tag or not current_title:
            issues.append(create_issue("title", "Missing or Empty Page Title", "critical", "structure", "Page missing <title> tag.", "<head>...</head>", "head > title", "A", "2.4.2 Page Titled", "<head></head>", "<head><title>Page Title</title></head>", "Add descriptive <title> tag."))
        elif len(current_title) > 60:
            issues.append(create_issue("title-long", "Page Title Too Long", "low", "structure", f"Title is {len(current_title)} chars (recommended: 50-60).", f"<title>{current_title}</title>", "head > title", "Best Practice", "2.4.2 Page Titled", f"<title>{current_title}</title>", f"<title>{current_title[:55]}...</title>", "Keep titles concise (50-60 chars)."))
        
        # 7. Missing lang attribute
        html_tag = soup.find('html')
        if not html_tag or not html_tag.get('lang'):
            issues.append(create_issue("lang", "Missing Language Declaration", "critical", "structure", "HTML missing lang attribute.", str(html_tag)[:100] if html_tag else "<html>", "html", "A", "3.1.1 Language of Page", "<html>", "<html lang=\"en\">", "Add lang attribute (e.g., lang=\"en\")."))
        
        # 8. Missing H1 heading
        h1_tags = soup.find_all('h1')
        if not h1_tags:
            issues.append(create_issue("h1", "Missing H1 Heading", "medium", "structure", "Page missing H1 heading.", "<body>...</body>", "body", "AA", "2.4.6 Headings and Labels", "<body><div>Content</div></body>", "<body><h1>Page Title</h1><div>Content</div></body>", "Add single H1 heading."))
        elif len(h1_tags) > 1:
            issues.append(create_issue("h1-multiple", "Multiple H1 Headings", "low", "structure", f"Page has {len(h1_tags)} H1 headings.", f"Found {len(h1_tags)} H1 elements", "h1", "Best Practice", "2.4.6 Headings and Labels", "<h1>First</h1><h1>Second</h1>", "<h1>Main Title</h1><h2>Section</h2>", "Use single H1, then H2-H6."))
        
        # 9. Empty headings
        for heading in headings:
            if not heading.get_text(strip=True):
                issues.append(create_issue(f"empty-heading-{len(issues)}", "Empty Heading", "medium", "structure", f"{heading.name.upper()} heading is empty.", str(heading)[:150], generate_selector(heading), "A", "1.3.1 Info and Relationships", f"<{heading.name}></{heading.name}>", f"<{heading.name}>Descriptive Text</{heading.name}>", "Add meaningful content to heading."))
        
        # 10. Buttons without accessible names
        buttons = soup.find_all(['button', 'input'])
        for btn in buttons[:50]:
            btn_type = btn.get('type', 'button' if btn.name == 'button' else '')
            if btn_type not in ['button', 'submit', 'reset'] and btn.name != 'button':
                continue
            
            text = btn.get_text(strip=True)
            aria_label = btn.get('aria-label') or btn.get('aria-labelledby')
            title = btn.get('title')
            has_icon = btn.find(['svg', 'i', 'span', 'img', 'use']) or any(cls in ' '.join(btn.get('class', [])).lower() for cls in ['icon', 'fa-', 'glyphicon'])
            
            if not text and not aria_label and not title:
                inferred_action = "close" if any(x in ' '.join(btn.get('class', [])).lower() for x in ['close', 'dismiss']) else "menu" if any(x in ' '.join(btn.get('class', [])).lower() for x in ['menu', 'nav']) else "action"
                issues.append(create_issue(f"{'icon-button' if has_icon else 'button'}-{len(issues)}", "Icon Button Without Accessible Name" if has_icon else "Button Without Accessible Name", "high" if has_icon else "critical", "forms", f"{'Icon-only' if has_icon else btn_type.capitalize()} button has no accessible name.", str(btn)[:150], generate_selector(btn), "A", "4.1.2 Name, Role, Value", f"<{btn.name}></{btn.name}>", f"<{btn.name} aria-label=\"{inferred_action.capitalize()}\"></{btn.name}>", f"Add aria-label (e.g., aria-label=\"{inferred_action.capitalize()}\")."))
        
        # 11. Tables without headers
        tables = soup.find_all('table')
        for table in tables:
            if not table.find_all(['th', 'thead']) and len(table.find_all('tr')) > 0:
                issues.append(create_issue(f"table-{len(issues)}", "Table Missing Headers", "high", "structure", "Table missing header cells.", str(table)[:200], generate_selector(table), "A", "1.3.1 Info and Relationships", "<table><tr><td>Name</td></tr></table>", "<table><thead><tr><th>Name</th></tr></thead></table>", "Convert first row <td> to <th> in <thead>."))
        
        # 12. Missing skip links
        nav_elements = soup.find_all(['header', 'nav', 'main', 'article', 'section'])
        skip_links = soup.find_all('a', href=lambda x: x and x.startswith('#') and any(k in (x.lower() or '') for k in ['skip', 'main', 'content']))
        if not skip_links and len(nav_elements) > 2:
            issues.append(create_issue("skip", "Missing Skip Navigation Link", "medium", "navigation", f"Page has {len(nav_elements)} navigation elements but no skip link.", "<body>...</body>", "body", "A", "2.4.1 Bypass Blocks", "<body><header>...</header><main>...</main></body>", "<body><a href=\"#main-content\">Skip to main content</a><main id=\"main-content\">...</main></body>", "Add skip link as first focusable element."))
        
        # 13. Missing main landmark
        if not soup.find('main') and len(soup.find_all(['article', 'section', 'div'])) > 3:
            issues.append(create_issue("main", "Missing Main Landmark", "low", "structure", "Page missing <main> landmark.", "<body>...</body>", "body", "Best Practice", "1.3.1 Info and Relationships", "<body><div>Content</div></body>", "<body><main>Content</main></body>", "Wrap primary content in <main>."))
        
        # 14. Duplicate IDs
        all_ids = {}
        for elem in soup.find_all(id=True):
            elem_id = elem.get('id')
            if elem_id in all_ids:
                issues.append(create_issue(f"duplicate-id-{len(issues)}", "Duplicate ID Attribute", "critical", "other", f"ID '{elem_id}' used multiple times.", str(elem)[:150], f"#{elem_id}", "A", "4.1.1 Parsing", f"<{all_ids[elem_id]['tag']} id=\"{elem_id}\"></{all_ids[elem_id]['tag']}>\n<{elem.name} id=\"{elem_id}\"></{elem.name}>", f"<{all_ids[elem_id]['tag']} id=\"{elem_id}\"></{all_ids[elem_id]['tag']}>\n<{elem.name} id=\"{elem_id}-2\"></{elem.name}>", f"IDs must be unique. Change second occurrence to '{elem_id}-2'."))
            else:
                all_ids[elem_id] = {'tag': elem.name}
        
        # 15. Required fields without indicators
        for inp in inputs:
            if inp.get('required') and inp.get('type', 'text') not in ['hidden', 'submit', 'button', 'reset']:
                inp_id = inp.get('id')
                label = soup.find('label', {'for': inp_id}) if inp_id else None
                if not label and inp.parent and inp.parent.name == 'label':
                    label = inp.parent
                label_text = label.get_text(strip=True) if label else ''
                
                if not inp.get('aria-required') and 'required' not in label_text.lower() and '*' not in label_text:
                    issues.append(create_issue(f"required-{len(issues)}", "Required Field Without Indicator", "medium", "forms", "Required field missing indicator.", str(inp)[:150], generate_selector(inp), "A", "3.3.2 Labels or Instructions", f"<input id=\"{inp_id or 'field'}\" required />", f"<label for=\"{inp_id or 'field'}\">Name <span aria-label=\"required\">*</span></label>\n<input id=\"{inp_id or 'field'}\" required aria-required=\"true\" />", "Indicate required fields visually (*) and programmatically (aria-required)."))
        
        # 16. ARIA misuse
        interactive_elements = soup.find_all(['a', 'button', 'input', 'select', 'textarea'])
        for elem in interactive_elements[:50]:
            if elem.get('aria-hidden') == 'true':
                tabindex = elem.get('tabindex')
                is_focusable = tabindex is None or (tabindex and int(tabindex) >= 0) if tabindex else True
                if is_focusable:
                    issues.append(create_issue(f"aria-hidden-{len(issues)}", "ARIA Hidden on Focusable Element", "critical", "other", f"Focusable {elem.name} has aria-hidden=\"true\".", str(elem)[:150], generate_selector(elem), "A", "4.1.2 Name, Role, Value", f"<{elem.name} aria-hidden=\"true\"></{elem.name}>", f"<{elem.name} aria-hidden=\"true\" tabindex=\"-1\"></{elem.name}>", "Add tabindex=\"-1\" or remove aria-hidden."))
        
        # 17. Images with redundant alt text
        for img in images:
            alt_text = img.get('alt', '')
            src = img.get('src', '') or img.get('data-src', '')
            if alt_text and src and len(alt_text) > 3:
                filename = src.split('/')[-1].split('.')[0].replace('-', ' ').replace('_', ' ').strip()
                if filename and alt_text.lower().strip() == filename.lower():
                    issues.append(create_issue(f"img-redundant-{len(issues)}", "Redundant Alt Text", "low", "images", f"Alt text '{alt_text}' matches filename.", str(img)[:150], generate_selector(img), "Best Practice", "1.1.1 Non-text Content", f"<img src=\"{src}\" alt=\"{alt_text}\" />", f"<img src=\"{src}\" alt=\"Descriptive text about image\" />", "Alt text should describe content, not repeat filename."))
        
        # Calculate compliance score
        severity_counts = {
            s: sum(1 for i in issues if i['severity'] == s) 
            for s in ['critical', 'high', 'medium', 'low']
        }
        
        base = 100 - (
            severity_counts['critical'] * 12 + 
            severity_counts['high'] * 6 + 
            severity_counts['medium'] * 2 + 
            severity_counts['low'] * 1
        )
        
        bonus = (
            (10 if severity_counts['critical'] == 0 else 0) + 
            (5 if severity_counts['high'] == 0 else 0) + 
            (3 if severity_counts['medium'] == 0 else 0)
        )
        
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
        raise Exception(f"Failed to fetch website: {str(e)}")
    except Exception as e:
        raise Exception(f"Scan failed: {str(e)}")

# PDF Export Functions
def escape_html_for_pdf(text: str) -> str:
    """Escape HTML characters for ReportLab Paragraph"""
    if not text:
        return ""
    return str(text).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def export_pdf(scanResult: Dict[str, Any]) -> Response:
    """Export scan results as PDF"""
    cors_headers = {
        "Access-Control-Allow-Origin": "http://localhost:5173",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
    }
    
    try:
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter)
        styles = getSampleStyleSheet()
        story = []
        
        title_style = ParagraphStyle(
            'CustomTitle', 
            parent=styles['Heading1'], 
            fontSize=24, 
            textColor=colors.HexColor('#1a1a1a'), 
            spaceAfter=30
        )
        
        story.append(Paragraph("Accessibility Scan Report", title_style))
        story.append(Paragraph(f"URL: {scanResult.get('url', 'N/A')}", styles['Normal']))
        story.append(Paragraph(f"Date: {scanResult.get('timestamp', 'N/A')}", styles['Normal']))
        story.append(Spacer(1, 0.3*inch))
        
        story.append(Paragraph(f"<b>Compliance Score: {scanResult.get('score', 0)}%</b>", styles['Heading2']))
        story.append(Paragraph(f"Total Issues: {scanResult.get('totalIssues', 0)}", styles['Normal']))
        story.append(Spacer(1, 0.2*inch))
        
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
        
        category_labels = {
            'images': 'Images & Media',
            'contrast': 'Color & Contrast',
            'structure': 'Structure & Headings',
            'forms': 'Forms & Labels',
            'navigation': 'Navigation & Links',
            'other': 'Other Issues'
        }
        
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
    except Exception as e:
        return Response(
            content=f"PDF generation failed: {str(e)}".encode(),
            status_code=500,
            media_type="text/plain",
            headers=cors_headers
        )

# Endpoints
@router.post("")
async def scan_website_endpoint(data: ScanRequest):
    """Scan a website for WCAG 2.1 compliance issues"""
    if data.html_content:
        result = scan_website(html_content=data.html_content, source_url=data.source_url or data.url)
    else:
        if not data.url:
            raise HTTPException(400, "Either url or html_content must be provided")
        result = scan_website(url=data.url)
    
    # Save scan to history if user_id provided
    if data.user_id and db is not None:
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

@router.options("/export-pdf")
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

@router.post("/export-pdf")
async def export_pdf_endpoint(request: PDFExportRequest):
    """Export scan results as PDF"""
    try:
        return export_pdf(request.scanResult)
    except KeyError as e:
        return Response(
            content=f"Missing required field: {str(e)}".encode(),
            status_code=400,
            media_type="text/plain",
            headers={
                "Access-Control-Allow-Origin": "http://localhost:5173",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type"
            }
        )
    except Exception as e:
        return Response(
            content=f"PDF generation failed: {str(e)}".encode(),
            status_code=500,
            media_type="text/plain",
            headers={
                "Access-Control-Allow-Origin": "http://localhost:5173",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type"
            }
        )
