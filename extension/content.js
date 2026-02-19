// Content script for AccessEase2 extension
const STORAGE_KEYS = {
  USER_ID: 'userId',
  USER_DATA: 'userData',
  PREFERENCES: 'preferences'
};
let injectedStyles = {};
let currentPreferences = {};
// Check if current page is AccessEase website (exclude from accessibility modes)
function isAccessEaseDomain() {
  const hostname = window.location.hostname.toLowerCase();
  const accesseaseDomains = [
    'localhost',
    '127.0.0.1',
    'accessease.com',
    // other domains
  ];
  return accesseaseDomains.some(domain => hostname === domain || hostname.endsWith('.' + domain));
}
async function loadPreferences() {
  // Don't apply accessibility modes to AccessEase's own website
  if (isAccessEaseDomain()) {
    return;
  }
  try {
    const result = await chrome.storage.local.get([STORAGE_KEYS.USER_ID, STORAGE_KEYS.PREFERENCES]);
    const userId = result[STORAGE_KEYS.USER_ID];
    
    if (userId) {
      const response = await chrome.runtime.sendMessage({
        action: 'getUserPreferences',
        userId: userId
      });
      
      if (response && response.success) {
        currentPreferences = response.preferences || {};
        applyPreferences(currentPreferences);
      } else if (result[STORAGE_KEYS.PREFERENCES]) {
        currentPreferences = result[STORAGE_KEYS.PREFERENCES];
        applyPreferences(currentPreferences);
      }
    } else if (result[STORAGE_KEYS.PREFERENCES]) {
      currentPreferences = result[STORAGE_KEYS.PREFERENCES];
      applyPreferences(currentPreferences);
    }
  } catch (error) {
    console.error('[AccessEase2] Error loading preferences:', error);
  }
}

function applyPreferences(prefs) {
  if (!prefs) return;
  
  // Don't apply accessibility modes to AccessEase's own website
  if (isAccessEaseDomain()) {
    return;
  }
  
  const body = document.body;
  const html = document.documentElement;
  
  const classesToRemove = [
    'a11y-preset-dyslexia', 'a11y-preset-low-vision', 'a11y-preset-adhd_cognitive',
    'a11y-preset-colorblind', 'a11y-preset-reading_comfort', 'a11y-high-contrast',
    'a11y-high-luminance-boost', 'a11y-colorblind-deutan', 'a11y-colorblind-protan',
    'a11y-colorblind-tritan', 'a11y-color-clarity', 'a11y-opendyslexic-font', 'a11y-text-spacing',
    'a11y-cognitive-focus', 'a11y-reduced-motion', 'a11y-reading-contrast-sepia',
    'a11y-enhanced-readability-mode', 'a11y-larger-text'
  ];
  
  body.classList.remove(...classesToRemove);
  html.classList.remove(...classesToRemove);
  
  const preset = prefs.accessibility_preset || 'none';
  if (preset !== 'none') {
    body.classList.add(`a11y-preset-${preset}`);
    html.classList.add(`a11y-preset-${preset}`);
    
    // Apply individual mode classes for presets so they can work together
    if (preset === 'low-vision' || preset === 'enhanced_visibility') {
      body.classList.add('a11y-high-contrast', 'a11y-high-luminance-boost');
      html.classList.add('a11y-high-contrast', 'a11y-high-luminance-boost');
    } else if (preset === 'dyslexia') {
      body.classList.add('a11y-opendyslexic-font', 'a11y-text-spacing');
      html.classList.add('a11y-opendyslexic-font', 'a11y-text-spacing');
    } else if (preset === 'adhd_cognitive' || preset === 'focus_mode') {
      body.classList.add('a11y-reduced-motion', 'a11y-cognitive-focus');
      html.classList.add('a11y-reduced-motion', 'a11y-cognitive-focus');
    } else if (preset === 'reading_comfort') {
      body.classList.add('a11y-reading-contrast-sepia', 'a11y-text-spacing');
      html.classList.add('a11y-reading-contrast-sepia', 'a11y-text-spacing');
    } else if (preset === 'colorblind') {
      body.classList.add('a11y-color-clarity');
      html.classList.add('a11y-color-clarity');
    }
  }
  
  // Apply individual modes (these work together and with presets)
  if (prefs.high_contrast) {
    body.classList.add('a11y-high-contrast');
    html.classList.add('a11y-high-contrast');
  }
  
  if (prefs.high_luminance_boost) {
    body.classList.add('a11y-high-luminance-boost');
    html.classList.add('a11y-high-luminance-boost');
  }
  
  // Unified Color Clarity Support mode (replaces individual colorblind modes)
  if (prefs.color_clarity || prefs.colorblind_deutan || prefs.colorblind_protan || prefs.colorblind_tritan) {
    body.classList.add('a11y-color-clarity');
    html.classList.add('a11y-color-clarity');
  }
  
  if (prefs.readability_font) {
    body.classList.add('a11y-opendyslexic-font');
    html.classList.add('a11y-opendyslexic-font');
  }
  
  if (prefs.text_spacing) {
    body.classList.add('a11y-text-spacing');
    html.classList.add('a11y-text-spacing');
  }
  
  if (prefs.cognitive_focus) {
    body.classList.add('a11y-cognitive-focus');
    html.classList.add('a11y-cognitive-focus');
  }
  
  if (prefs.reduced_motion) {
    body.classList.add('a11y-reduced-motion');
    html.classList.add('a11y-reduced-motion');
  }
  
  if (prefs.reading_contrast_sepia) {
    body.classList.add('a11y-reading-contrast-sepia');
    html.classList.add('a11y-reading-contrast-sepia');
  }
  
  if (prefs.enhanced_readability_mode) {
    body.classList.add('a11y-enhanced-readability-mode');
    html.classList.add('a11y-enhanced-readability-mode');
  }
  
  if (prefs.larger_text) {
    body.classList.add('a11y-larger-text');
    html.classList.add('a11y-larger-text');
  }
  
  injectStylesheet();
}

function injectStylesheet() {
  if (injectedStyles.stylesheet) return;
  
  // Don't inject styles on AccessEase's own website
  if (isAccessEaseDomain()) {
    // Mark the page to exclude from all accessibility styles
    document.documentElement.setAttribute('data-accessease-exclude', 'true');
    document.body.setAttribute('data-accessease-exclude', 'true');
    return;
  }
  
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = chrome.runtime.getURL('a11y-styles.css');
  link.id = 'accessease2-styles';
  document.head.appendChild(link);
  injectedStyles.stylesheet = link;
}

document.addEventListener('mouseup', handleTextSelection);

async function handleTextSelection() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.toString().trim().length < 10) return;
  
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const currentSelection = window.getSelection();
  if (!currentSelection || currentSelection.isCollapsed) return;
  
  showSimplifyButton(currentSelection);
}

function showSimplifyButton(selection) {
  const existingBtn = document.getElementById('accessease2-simplify-btn');
  if (existingBtn) existingBtn.remove();
  
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  const selectedText = selection.toString().trim();
  const storedRange = range.cloneRange();
  
  const button = document.createElement('button');
  button.id = 'accessease2-simplify-btn';
  button.textContent = 'Simplify Text';
  button.style.cssText = `
    position: fixed;
    top: ${rect.top + window.scrollY - 40}px;
    left: ${rect.left + window.scrollX + (rect.width / 2) - 60}px;
    background: #4F46E5;
    color: white;
    border: none;
    padding: 8px 16px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    z-index: 10000;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
  `;
  
  button.addEventListener('click', async () => {
    button.textContent = 'Simplifying...';
    button.disabled = true;
    
    try {
      const result = await chrome.storage.local.get([STORAGE_KEYS.USER_ID, STORAGE_KEYS.USER_DATA]);
      const userId = result[STORAGE_KEYS.USER_ID];
      const userData = result[STORAGE_KEYS.USER_DATA];
      const aiMode = currentPreferences.ai_mode || userData?.ai_mode || 'enhanced_readability';
      
      const response = await chrome.runtime.sendMessage({
        action: 'simplifyText',
        text: selectedText,
        userId: userId,
        aiMode: aiMode
      });

      if (response && response.success && response.rewritten) {
        showRewriteOverlay({
          original: selectedText,
          rewritten: response.rewritten,
          original_score: response.original_score ?? null,
          new_score: response.new_score ?? null,
          improvement_percent: response.improvement_percent ?? null,
          onApply: () => {
            storedRange.deleteContents();
            const textNode = document.createTextNode(response.rewritten);
            storedRange.insertNode(textNode);
            showNotification('Text updated successfully!', 'success');
          }
        });
      } else {
        showNotification(response?.error || 'Failed to simplify text', 'error');
      }
    } catch (error) {
      console.error('[AccessEase2] Error:', error);
      showNotification('Error simplifying text', 'error');
    } finally {
      button.remove();
    }
  });
  
  document.body.appendChild(button);
  
  setTimeout(() => button.remove(), 5000);
  document.addEventListener('click', (e) => {
    if (e.target !== button) {
      button.remove();
    }
  }, { once: true });
}

function showRewriteOverlay({ original, rewritten, onApply, original_score = null, new_score = null, improvement_percent = null }) {
  const existingOverlay = document.getElementById('accessease2-rewrite-overlay');
  if (existingOverlay) existingOverlay.remove();

  const overlay = document.createElement('div');
  overlay.id = 'accessease2-rewrite-overlay';
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    backdrop-filter: blur(4px);
    z-index: 10002;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  `;

  const panel = document.createElement('div');
  panel.style.cssText = `
    max-width: 1200px;
    width: 100%;
    background: #ffffff;
    border-radius: 16px;
    box-shadow: 0 20px 40px rgba(15, 23, 42, 0.25);
    border: 1px solid rgba(148, 163, 184, 0.4);
    overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  `;

  panel.innerHTML = `
    <div style="padding: 20px 24px; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <div style="font-size: 16px; font-weight: 700; color: #0f172a;">Accessibility Rewrite Preview</div>
        <div style="font-size: 12px; color: #64748b;">Review the rewritten version before applying.</div>
      </div>
      <button id="accessease2-overlay-close" style="border: none; background: #f1f5f9; color: #0f172a; padding: 6px 10px; border-radius: 8px; cursor: pointer; font-weight: 600;">Close</button>
    </div>
    <div style="padding: 12px 24px; display: flex; align-items:center; justify-content: flex-start;">
      <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:14px 32px 14px 24px;border-radius:12px;font-size:15px;color:#0f172a;min-width:0;width:100%;display:flex;align-items:center;gap:32px;box-sizing:border-box;">
        <div style="font-weight:700;margin-right:32px;color:#374151;min-width:220px;">Usability Optimization Score</div>
        <div style="font-size:15px;color:#0f172a;min-width:120px;">Original: <strong id="accessease2-metric-original">—</strong></div>
        <div style="font-size:15px;color:#0f172a;min-width:120px;">Rewritten: <strong id="accessease2-metric-new">—</strong></div>
        <div style="font-size:15px;margin-left:24px;min-width:140px;">Improvement: <strong id="accessease2-metric-impr" style="color:green">—</strong></div>
      </div>
    </div>
    <div style="padding: 20px 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; max-height: calc(90vh - 140px); overflow-y: auto;">
      <div>
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #94a3b8; margin-bottom: 6px;">Original</div>
        <div style="padding: 12px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; white-space: pre-wrap; max-height: calc(90vh - 200px); overflow-y: auto; word-wrap: break-word;">${escapeHtml(original)}</div>
      </div>
      <div>
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #94a3b8; margin-bottom: 6px;">Rewritten</div>
        <div id="accessease2-overlay-rewrite" style="padding: 12px; border-radius: 10px; background: #f0fdf4; border: 1px solid #bbf7d0; color: #0f172a; font-size: 14px; max-height: calc(90vh - 200px); overflow-y: auto; word-wrap: break-word; line-height: 1.6;">${renderMarkdown(rewritten)}</div>
      </div>
    </div>
    <div style="padding: 16px 24px; border-top: 1px solid #e2e8f0; display: flex; gap: 8px; justify-content: flex-end;">
      <button id="accessease2-overlay-copy" style="border: 1px solid #cbd5f5; background: #eef2ff; color: #3730a3; padding: 8px 14px; border-radius: 10px; font-weight: 600; cursor: pointer;">Copy</button>
      <button id="accessease2-overlay-apply" style="border: none; background: #4f46e5; color: #ffffff; padding: 8px 18px; border-radius: 10px; font-weight: 700; cursor: pointer;">Apply</button>
    </div>
  `;

  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) overlay.remove();
  });

  panel.querySelector('#accessease2-overlay-close').addEventListener('click', () => overlay.remove());
  panel.querySelector('#accessease2-overlay-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(rewritten);
      showNotification('Copied rewritten text.', 'success');
    } catch (error) {
      showNotification('Unable to copy text.', 'error');
    }
  });
  panel.querySelector('#accessease2-overlay-apply').addEventListener('click', () => {
    if (typeof onApply === 'function') {
      onApply();
    }
    overlay.remove();
  });

  // Populate metrics if provided
  try {
    if (typeof original_score !== 'undefined' && original_score !== null) {
      const el = panel.querySelector('#accessease2-metric-original');
      if (el) el.textContent = String(original_score);
    }
    if (typeof new_score !== 'undefined' && new_score !== null) {
      const el = panel.querySelector('#accessease2-metric-new');
      if (el) el.textContent = String(new_score);
    }
    if (typeof improvement_percent !== 'undefined' && improvement_percent !== null) {
      const el = panel.querySelector('#accessease2-metric-impr');
      if (el) {
        el.textContent = String(improvement_percent) + '%';
        el.style.color = (improvement_percent > 0) ? 'green' : (improvement_percent < 0 ? 'red' : '#374151');
      }
    }
  } catch (err) {
    // ignore
  }
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderMarkdown(text) {
  if (!text) return '';
  
  // Split into lines for processing
  const lines = text.split('\n');
  let html = '';
  let inList = false;
  let listType = '';
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (!line) {
      if (inList) {
        html += `</${listType}>\n`;
        inList = false;
      }
      html += '<br>';
      continue;
    }
    
    // Escape HTML
    line = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    
    // Headings
    if (line.match(/^### /)) {
      if (inList) { html += `</${listType}>\n`; inList = false; }
      html += `<h3 style="font-size: 16px; font-weight: 700; margin-top: 12px; margin-bottom: 8px; color: #0f172a;">${line.substring(4)}</h3>\n`;
    } else if (line.match(/^## /)) {
      if (inList) { html += `</${listType}>\n`; inList = false; }
      html += `<h2 style="font-size: 18px; font-weight: 700; margin-top: 16px; margin-bottom: 10px; color: #0f172a;">${line.substring(3)}</h2>\n`;
    } else if (line.match(/^# /)) {
      if (inList) { html += `</${listType}>\n`; inList = false; }
      html += `<h1 style="font-size: 20px; font-weight: 700; margin-top: 20px; margin-bottom: 12px; color: #0f172a;">${line.substring(2)}</h1>\n`;
    }
    // Unordered lists
    else if (line.match(/^[\*\-\+] /)) {
      if (!inList || listType !== 'ul') {
        if (inList) html += `</${listType}>\n`;
        html += '<ul style="margin-left: 20px; margin-top: 8px; margin-bottom: 8px; list-style-type: disc;">\n';
        inList = true;
        listType = 'ul';
      }
      const content = line.replace(/^[\*\-\+] /, '');
      html += `<li style="margin-bottom: 4px;">${content}</li>\n`;
    }
    // Ordered lists
    else if (line.match(/^\d+\. /)) {
      if (!inList || listType !== 'ol') {
        if (inList) html += `</${listType}>\n`;
        html += '<ol style="margin-left: 20px; margin-top: 8px; margin-bottom: 8px; list-style-type: decimal;">\n';
        inList = true;
        listType = 'ol';
      }
      const content = line.replace(/^\d+\. /, '');
      html += `<li style="margin-bottom: 4px;">${content}</li>\n`;
    }
    // Regular paragraph
    else {
      if (inList) {
        html += `</${listType}>\n`;
        inList = false;
      }
      html += `<p style="margin-bottom: 8px;">${line}</p>\n`;
    }
  }
  
  if (inList) html += `</${listType}>\n`;
  
  // Process bold and italic in the final HTML
  html = html.replace(/\*\*([^*]+?)\*\*/g, '<strong style="font-weight: 600;">$1</strong>');
  html = html.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '<em>$1</em>');
  
  return html;
}

function showNotification(message, type) {
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${type === 'success' ? '#10B981' : '#EF4444'};
    color: white;
    padding: 12px 20px;
    border-radius: 6px;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
    z-index: 10001;
    font-size: 14px;
    max-width: 300px;
  `;
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.opacity = '0';
    notification.style.transition = 'opacity 0.3s';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// Listen for preference changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes[STORAGE_KEYS.PREFERENCES] || changes[STORAGE_KEYS.USER_ID])) {
    loadPreferences();
  }
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', loadPreferences);
} else {
  loadPreferences();
}

