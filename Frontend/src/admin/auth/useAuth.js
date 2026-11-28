import { useContext } from 'react';
import { AuthContext } from './AuthContext';

/** The logged-in admin user, their permissions and login/logout. Use below <AuthProvider>. */
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an <AuthProvider>');
  return ctx;
};

export default useAuth;
