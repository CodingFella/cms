// editor/src/hooks/useApi.js

import { useNavigate } from 'react-router-dom';
import { useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext'; 

export function useApi() {
  const navigate = useNavigate();
  const { logout } = useAuth(); 

  const api = useCallback(async (path, options = {}) => {
    // Deep merge headers safely
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    // stringify JSON body if an object is passed; files are sent as they are
    let body = options.body;
    if (body && typeof body === 'object' && !(body instanceof Blob)) {
      body = JSON.stringify(body);
    }

    const res = await fetch(path, { ...options, headers, body });

    // logout if unauthorized
    if (res.status === 401) {
      logout(); // Clear the user context memory
      navigate('/login');
      throw new Error('Session expired'); 
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      const error = new Error(err.error || `HTTP ${res.status}`);
      error.fields = err.fields; // validation messages by field, if any
      throw error;
    }

    if (res.status === 204) return null;
    return res.json();
    
  }, [navigate, logout]);

  return api;
}