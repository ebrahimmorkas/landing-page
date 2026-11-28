import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Form from '../../components/common/Form';
import Card from '../../components/common/Card';
import Alert from '../../components/common/Alert';
import Spinner from '../../components/common/Spinner';
import { useAuth } from '../auth/useAuth';
import { ADMIN_BASE_PATH } from '../constants';

const LOGIN_FIELDS = [
  { name: 'identifier', type: 'text', label: 'Email or phone number', required: true, autoComplete: 'username', maxLength: 254 },
  { name: 'password', type: 'password', label: 'Password', required: true, autoComplete: 'current-password', maxLength: 72 },
];

// Only paths inside the admin panel are followed after login (never an outside URL).
const safeReturnPath = (from) =>
  typeof from === 'string' && from.startsWith(`${ADMIN_BASE_PATH}/`) && !from.startsWith('//') ? from : ADMIN_BASE_PATH;

const LoginPage = () => {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const returnTo = safeReturnPath(location.state?.from);

  if (status === 'loading') return <Spinner fullScreen label="Loading" />;
  if (status === 'authenticated') return <Navigate to={returnTo} replace />;

  const handleSubmit = async (values) => {
    setError('');
    try {
      await login({ identifier: values.identifier.trim(), password: values.password });
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(err?.errors?.[0]?.message || err?.message || 'Could not log in.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card title="Admin panel" subtitle="Log in to manage your website" className="w-full max-w-sm">
        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}
        <Form fields={LOGIN_FIELDS} onSubmit={handleSubmit} submitLabel="Log in" submitButtonProps={{ fullWidth: true }} errorSummary="" />
      </Card>
    </div>
  );
};

export default LoginPage;
