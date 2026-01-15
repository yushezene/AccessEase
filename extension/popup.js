// AccessEase2 Extension Popup Script
const API_BASE = 'http://localhost:8000';
const DASHBOARD_URL = 'http://localhost:5173'; // AccessEase web app URL
// DOM elements
const authSection = document.getElementById('authSection');
const userSection = document.getElementById('userSection');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const loginButton = document.getElementById('loginButton');
const registerNowButton = document.getElementById('registerNowButton');
const logoutButton = document.getElementById('logoutButton');
const openPreferencesButton = document.getElementById('openPreferencesButton');
const errorMessage = document.getElementById('errorMessage');
const successMessage = document.getElementById('successMessage');
const userEmail = document.getElementById('userEmail');
const userRole = document.getElementById('userRole');
const userAiMode = document.getElementById('userAiMode');
// Initialize popup
async function init() {
  try {
    const result = await chrome.storage.local.get(['userId', 'userData']);
    
    if (result.userId && result.userData) {
      showUserSection(result.userData);
    } else {
      showAuthSection();
    }
  } catch (error) {
    console.error('Error initializing popup:', error);
    showAuthSection();
  }
}

function showAuthSection() {
  authSection.classList.remove('hidden');
  userSection.classList.add('hidden');
  emailInput.value = '';
  passwordInput.value = '';
  hideMessages();
}

function showUserSection(userData) {
  authSection.classList.add('hidden');
  userSection.classList.remove('hidden');
  userEmail.textContent = userData.email || 'User';
  userRole.textContent = userData.role || 'user';
  const fallbackMode = formatModeLabel(userData.ai_mode);
  userAiMode.textContent = `AI Mode: ${fallbackMode}`;
  loadUserPreferences(userData.user_id);
  hideMessages();
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.remove('hidden');
  successMessage.classList.add('hidden');
}

function showSuccess(message) {
  successMessage.textContent = message;
  successMessage.classList.remove('hidden');
  errorMessage.classList.add('hidden');
}

function hideMessages() {
  errorMessage.classList.add('hidden');
  successMessage.classList.add('hidden');
}

async function login() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showError('Please enter both email and password');
    return;
  }

  hideMessages();
  loginButton.disabled = true;
  loginButton.textContent = 'Logging in...';

  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Login failed');
    }

    const data = await response.json();
    const userData = data.user;

    // Store user data
    await chrome.storage.local.set({
      userId: userData.user_id,
      userData: userData
    });

    showSuccess('Login successful!');
    setTimeout(() => {
      showUserSection(userData);
    }, 500);
  } catch (error) {
    showError(error.message || 'Login failed. Please try again.');
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = 'Login';
  }
}

function redirectToRegister() {
  // Open the landing page in a new tab for registration
  chrome.tabs.create({ url: DASHBOARD_URL });
  window.close(); // Close popup
}

async function logout() {
  try {
    await chrome.storage.local.remove(['userId', 'userData', 'preferences']);
    showAuthSection();
    hideMessages();
  } catch (error) {
    console.error('Error logging out:', error);
    showError('Error logging out');
  }
}

function openPreferences() {
  chrome.tabs.create({ url: `${DASHBOARD_URL}#preferences` });
  window.close();
}

function formatModeLabel(mode) {
  const labels = {
    simplified_language: 'Simplified Language',
    enhanced_readability: 'Enhanced Readability',
    cognitive_load_reduction: 'Cognitive Load Reduction',
    distraction_reduced_focus: 'Distraction-Reduced Focus',
    visual_comfort_clarity: 'Visual Comfort & Clarity'
  };
  if (!mode) return 'Enhanced Readability';
  return labels[mode] || mode.replace(/_/g, ' ');
}

async function loadUserPreferences(userId) {
  if (!userId) return;
  try {
    const response = await fetch(`${API_BASE}/user/${userId}/preferences`);
    if (!response.ok) {
      return;
    }
    const data = await response.json();
    const mode = data?.preferences?.ai_mode;
    if (mode) {
      userAiMode.textContent = `AI Mode: ${formatModeLabel(mode)}`;
      await chrome.storage.local.set({ preferences: data.preferences || {} });
    }
  } catch (error) {
    console.error('Error loading preferences:', error);
  }
}

// Event listeners
loginButton.addEventListener('click', login);
registerNowButton.addEventListener('click', redirectToRegister);
logoutButton.addEventListener('click', logout);
openPreferencesButton.addEventListener('click', openPreferences);

// Allow Enter key to submit
emailInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    passwordInput.focus();
  }
});

passwordInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    login();
  }
});

// Initialize on load
init();
