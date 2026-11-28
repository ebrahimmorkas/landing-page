import { Navigate, useLocation } from 'react-router-dom';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Button from '../../components/common/Buttons';
import { useAuth } from '../auth/useAuth';
import { ADMIN_LOGIN_PATH, USER_ROLES } from '../constants';

/**
 * Only logged-in admin-panel accounts (role 'vendor') get past this. Anyone
 * else goes to the login page, which brings them back to the page they asked
 * for (location.state.from) after logging in.
 */
const RequireAuth = ({ children }) => {
  const { status, user, error, reload, logout } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Spinner fullScreen label="Loading" />;

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <EmptyState title="Could not load the admin panel" description={error} action={<Button onClick={reload}>Try again</Button>} />
      </div>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to={ADMIN_LOGIN_PATH} replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  // A website visitor's account can log in, but not use the admin panel.
  if (user?.role !== USER_ROLES.VENDOR) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <EmptyState
          title="This account can't use the admin panel"
          description="Log in with your business account instead."
          action={<Button onClick={logout}>Log out</Button>}
        />
      </div>
    );
  }

  return children;
};

export default RequireAuth;
