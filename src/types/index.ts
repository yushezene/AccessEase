export interface User {
  user_id: string;
  email: string;
  role: string;
  ai_mode: string;
  preferences: Record<string, any>;
}

