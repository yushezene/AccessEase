const API_BASE = 'http://localhost:8000';

export interface User {
  user_id: string;
  email: string;
  role: string;
  ai_mode: string;
  preferences: Record<string, any>;
}

export interface AuthResponse {
  user: User;
}

export interface LearningProgress {
  completed_conditions: string[];
  completed_sections: Record<string, string[]>;
  quiz_scores: Record<string, number>;
  last_viewed: string | null;
}

export const api = {
  register: async (email: string, password: string, role: string = "developer"): Promise<AuthResponse> => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, role })
    });
    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Registration failed');
    }
    return res.json();
  },

  login: async (email: string, password: string): Promise<AuthResponse> => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Login failed');
    }
    return res.json();
  },

  getLearningProgress: async (userId: string): Promise<LearningProgress> => {
    const res = await fetch(`${API_BASE}/user/${userId}/learning-progress`);
    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Failed to load learning progress');
    }
    return res.json();
  },

  updateLearningProgress: async (userId: string, progress: LearningProgress): Promise<LearningProgress> => {
    const res = await fetch(`${API_BASE}/user/${userId}/learning-progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(progress)
    });
    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Failed to save learning progress');
    }
    const result = await res.json();
    return result.learning_progress;
  },

  searchTopics: async (query: string): Promise<{ answer: string; resources?: Array<{ title: string; url: string; type: string }> }> => {
    const res = await fetch(`${API_BASE}/ai/search-topics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: query.trim() })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Search failed');
    }
    return res.json();
  }
};

