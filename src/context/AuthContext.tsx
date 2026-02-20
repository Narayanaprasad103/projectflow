import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { User } from '../data/mockData';
import { apiFetch } from '../lib/api';
import { useFeedback } from './FeedbackContext';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, inviteToken?: string) => Promise<void>;
  updateProfile: (updates: Partial<Pick<User, 'name' | 'email' | 'avatarLetter'>>) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { pushApiError } = useFeedback();
  const [user, setUser] = useState<User | null>(() => {
    const stored = sessionStorage.getItem('projectflow-user');
    return stored ? JSON.parse(stored) : null;
  });

  const login = useCallback(async (email: string, password: string) => {
    try {
      const data = await apiFetch<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      sessionStorage.setItem('projectflow-token', data.token);
      sessionStorage.setItem('projectflow-user', JSON.stringify(data.user));
      setUser(data.user);
    } catch (error) {
      pushApiError(error);
      throw error;
    }
  }, [pushApiError]);

  const register = useCallback(async (name: string, email: string, password: string, inviteToken?: string) => {
    try {
      const data = await apiFetch<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, inviteToken }),
      });
      sessionStorage.setItem('projectflow-token', data.token);
      sessionStorage.setItem('projectflow-user', JSON.stringify(data.user));
      setUser(data.user);
    } catch (error) {
      pushApiError(error);
      throw error;
    }
  }, [pushApiError]);

  const updateProfile = useCallback(async (updates: Partial<Pick<User, 'name' | 'email' | 'avatarLetter'>>) => {
    try {
      const data = await apiFetch<User>('/auth/me', {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify(updates),
      });
      sessionStorage.setItem('projectflow-user', JSON.stringify(data));
      setUser(data);
    } catch (error) {
      pushApiError(error);
      throw error;
    }
  }, [pushApiError]);

  const logout = useCallback(() => {
    setUser(null);
    sessionStorage.removeItem('projectflow-token');
    sessionStorage.removeItem('projectflow-user');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        updateProfile,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
