import { Navigate, Outlet } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from '../../contexts/auth/AuthContext';
import { useAlert } from '../../contexts/alert/AlertContext';
import { useConfig } from '../../contexts/config/ConfigContext';
import { useAuthStorage } from '../../hooks/auth/useAuthStorage';

const AuthPage = ({ children }) => {

  const { isAuthenticated, isCredentialLogin } = useAuth();
  const { activeAlert } = useAlert();
  const { autoLogin } = useConfig();
  const { token } = useAuthStorage();

  useEffect(() => {

    // A credential login (#213) is guarded as with autologin off.
    if (!isAuthenticated && !token && (!autoLogin || isCredentialLogin)) {

      activeAlert('danger', 'Non sei autorizzato');

    }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Check per l'effettivo controllo del token
  if (isAuthenticated === null) {
    return null;
  }

  // Children given (e.g. <AuthPage><Dashboard /></AuthPage>) win over the nested route (#119).
  return isAuthenticated ? (children ?? <Outlet />) : <Navigate to="/" replace />

};

export default AuthPage;