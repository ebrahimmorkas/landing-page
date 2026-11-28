import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { ACTIONS, ADMIN_BASE_PATH } from '../constants';

/**
 * A module page opens only for users who may view it (and only while the
 * module's feature is on - /me leaves switched-off modules out). Otherwise
 * back to the admin home, which picks a module the user can open.
 */
const RequireModule = ({ code, children }) => {
  const { can } = useAuth();
  if (!can(code, ACTIONS.VIEW)) return <Navigate to={ADMIN_BASE_PATH} replace />;
  return children;
};

export default RequireModule;
