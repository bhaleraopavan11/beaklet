import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { setPendingOrder } from '../../components/checkout/orderStore.js';

export default function Logout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    setPendingOrder(null); // the next person at this computer must not inherit it
    logout()
      .catch(() => {})
      .finally(() => navigate('/my-account/', { replace: true }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <p role="status">Logging out…</p>;
}
