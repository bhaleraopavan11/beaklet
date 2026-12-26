import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

const CARDS = [
  ['Your orders', 'orders/'],
  ['Your addresses', 'edit-address/'],
  ['Account details', 'edit-account/'],
];

export default function Dashboard() {
  const { user } = useAuth();
  const { state } = useLocation();
  const name = user.firstName || user.email;
  return (
    <div className="woocommerce-MyAccount-content">
      {state?.notice && <div className="woocommerce-message" role="status">{state.notice}</div>}
      <p>
        Hello <strong>{name}</strong> (not <strong>{name}</strong>? <Link to="/my-account/customer-logout/">Log out</Link>)
      </p>
      <p>
        From your account dashboard you can view your <Link to="/my-account/orders/">recent orders</Link>, manage your{' '}
        <Link to="/my-account/edit-address/">shipping and billing addresses</Link>, and{' '}
        <Link to="/my-account/edit-account/">edit your password and account details</Link>.
      </p>
      <div className="bk-acc-cards">
        {CARDS.map(([label, path]) => (
          <Link key={path} className="bk-acc-card" to={`/my-account/${path}`}>
            <strong>{label}</strong><span aria-hidden="true">&rarr;</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
