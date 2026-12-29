import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/auth/useAuth.js';

const AuthPage = ({ children }) => {

  const { isAuthenticated } = useAuth();

  // Check per l'effettivo controllo del token
  if (isAuthenticated === null) {
    return null;
  }

  // Senza sessione basta il passaggio al login, senza alert (#543): una sessione scaduta o rifiutata
  // dal server (401) ha già il suo.
  // I children passati (es. <AuthPage><Dashboard /></AuthPage>) vincono sulla route annidata (#119).
  return isAuthenticated ? (children ?? <Outlet />) : <Navigate to="/" replace />

};

export default AuthPage;