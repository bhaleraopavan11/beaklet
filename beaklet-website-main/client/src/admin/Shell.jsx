// Menu on the left on a wide screen, bar at the bottom on a phone.
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Dialog, Button } from './ui.jsx';

const MAIN = [
  { to: '/admin', label: 'Home', icon: 'home', end: true },
  { to: '/admin/orders', label: 'Orders', icon: 'orders' },
  { to: '/admin/products', label: 'Products', icon: 'products' },
  { to: '/admin/messages', label: 'Messages', icon: 'messages' },
];
const MORE = [
  { to: '/admin/customers', label: 'Customers', icon: 'customers' },
  { to: '/admin/reviews', label: 'Reviews', icon: 'reviews' },
  { to: '/admin/discounts', label: 'Discount codes', icon: 'discounts' },
  { to: '/admin/newsletter', label: 'Newsletter list', icon: 'newsletter' },
  { to: '/admin/carts', label: 'Abandoned carts', icon: 'carts' },
  { to: '/admin/settings', label: 'Settings', icon: 'settings' },
  { to: '/admin/security', label: 'Security', icon: 'security' },
  { to: '/admin/activity', label: 'Activity log', icon: 'activity' },
];

const Item = ({ to, label, icon, end }) => (
  <NavLink to={to} end={end} className="bka-navlink">
    <Icon name={icon} />
    <span>{label}</span>
  </NavLink>
);

export default function Shell({ user, onSignOut, children }) {
  const [more, setMore] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMore(false), [pathname]);
  const inMore = MORE.some((m) => pathname.startsWith(m.to));

  const account = (
    <div className="bka-account">
      <span title={user.email}>{user.email}</span>
      <a href="/" target="_blank" rel="noreferrer">
        Open the shop
      </a>
      <button type="button" className="bka-linkbtn" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );

  return (
    <div className="bka-shell">
      <a className="bka-skiplink" href="#bka-main">
        Skip to content
      </a>
      <nav className="bka-side" aria-label="Shop admin">
        <p className="bka-brand">
          <strong>Beaklet</strong> shop admin
        </p>
        {MAIN.map((m) => (
          <Item key={m.to} {...m} />
        ))}
        {MORE.map((m) => (
          <Item key={m.to} {...m} />
        ))}
        {account}
      </nav>
      <main className="bka-main" id="bka-main">
        {children}
      </main>
      <nav className="bka-bottom" aria-label="Shop admin">
        {MAIN.map((m) => (
          <Item key={m.to} {...m} />
        ))}
        <button type="button" className={`bka-navlink ${inMore ? 'active' : ''}`} onClick={() => setMore(true)}>
          <Icon name="more" />
          <span>More</span>
        </button>
      </nav>
      {more && (
        <Dialog title="More" onClose={() => setMore(false)} actions={<Button onClick={() => setMore(false)}>Close</Button>}>
          <div className="bka-morelist">
            {MORE.map((m) => (
              <Item key={m.to} {...m} />
            ))}
          </div>
          {account}
        </Dialog>
      )}
    </div>
  );
}
