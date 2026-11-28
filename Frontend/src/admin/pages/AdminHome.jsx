import { Navigate } from 'react-router-dom';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../auth/useAuth';
import { ADMIN_MODULES } from '../adminModules';
import { ACTIONS } from '../constants';

/** /admin itself: opens the first module the user can view. */
const AdminHome = () => {
  const { can } = useAuth();
  const first = ADMIN_MODULES.find((module) => can(module.code, ACTIONS.VIEW));

  if (first) return <Navigate to={first.path} replace />;

  return (
    <EmptyState
      title="Nothing to manage yet"
      description="No admin modules are available for your account. Contact the website owner if you think this is wrong."
    />
  );
};

export default AdminHome;
