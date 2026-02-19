// Service worker for AccessEase2 extension
const API_BASE = 'http://localhost:8000';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'simplifyText') {
    handleSimplifyText(message.text, message.userId, message.aiMode)
      .then(result => sendResponse(result))
      .catch(error => {
        console.error('[AccessEase2] Error simplifying text:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }
  
  if (message.action === 'getUserPreferences') {
    handleGetUserPreferences(message.userId)
      .then(result => sendResponse(result))
      .catch(error => {
        console.error('[AccessEase2] Error fetching preferences:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }
});

async function handleSimplifyText(text, userId, aiMode = 'enhanced_readability') {
  try {
    if (!userId) {
      return { success: false, error: 'User not logged in' };
    }

    const response = await fetch(`${API_BASE}/ai/rewrite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        mode: aiMode,
        user_id: userId
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || 'Failed to rewrite text');
    }

    const data = await response.json();
    return {
      success: true,
      rewritten: data.rewritten,
      original_score: data.original_score ?? null,
      new_score: data.new_score ?? null,
      improvement_percent: data.improvement_percent ?? null
    };
  } catch (error) {
    return { success: false, error: error.message || 'Network error' };
  }
}

async function handleGetUserPreferences(userId) {
  try {
    if (!userId) {
      return { success: false, error: 'User ID required' };
    }

    const response = await fetch(`${API_BASE}/user/${userId}/preferences`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch preferences');
    }

    const data = await response.json();
    return { success: true, preferences: data.preferences || {} };
  } catch (error) {
    return { success: false, error: error.message || 'Network error' };
  }
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AccessEase2] Extension installed');
});
