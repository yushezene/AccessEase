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
        selection.deleteContents();
        const textNode = document.createTextNode(response.rewritten);
        range.insertNode(textNode);
        showNotification('Text simplified successfully!', 'success');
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

