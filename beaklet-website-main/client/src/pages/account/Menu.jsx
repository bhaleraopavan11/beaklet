import { Link, useLocation } from 'react-router-dom';

const ITEMS = [
  ['dashboard', 'Dashboard', ''],
  ['orders', 'Orders', 'orders/'],
  ['edit-address', 'Addresses', 'edit-address/'],
  ['edit-account', 'Account details', 'edit-account/'],
  ['customer-logout', 'Log out', 'customer-logout/'],
];

export default function Menu() {
  const section = useLocation().pathname.split('/')[2] || 'dashboard';
  const current = section === 'view-order' ? 'orders' : section;
  return (
    <nav className="woocommerce-MyAccount-navigation" aria-label="Account pages">
      <ul>
        {ITEMS.map(([key, label, path]) => (
          <li key={key} className={`woocommerce-MyAccount-navigation-link${key === current ? ' is-active' : ''}`}>
            <Link to={`/my-account/${path}`} aria-current={key === current ? 'page' : undefined}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
