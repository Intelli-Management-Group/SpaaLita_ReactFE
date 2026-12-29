import type { ReactElement } from 'react';
import { useAppSelector } from '../../store/hooks';
import Login from '../../Pages/MyAccount/Login';

interface Props {
  children: ReactElement;
}

// Renders its children only for a logged-in user; everyone else gets the login form
const ProtectedRoute = ({ children }: Props) => {
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);

  if (!isLoggedIn) {
    return <Login />;
  }

  return children;
};

export default ProtectedRoute;
