import { createContext } from 'react';

// { status: 'loading' | 'authenticated' | 'anonymous' | 'error', user, permissions,
//   error, login, logout, reload, can(moduleCode, action) } - see AuthProvider.jsx
export const AuthContext = createContext(null);
