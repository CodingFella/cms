// editor/src/contexts/AuthContext.js
//
// The context object and its hook live here, apart from the provider component
// in AuthProvider.jsx: a module that exports both a component and other values
// breaks React Fast Refresh (react-refresh/only-export-components).

import { createContext, useContext } from 'react';

/** @type {React.Context<{ user, login, logout } | null>} */
export const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
