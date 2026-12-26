import { Route, Routes, useLocation } from 'react-router-dom';
import BackLink from '../../components/layout/BackLink.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBodyClass } from '../../hooks/useBodyClass.js';
import { usePageTitle } from '../../hooks/usePageTitle.js';
import '../../styles/pages/account.css';
import Addresses, { EditAddress } from './Addresses.jsx';
import Dashboard from './Dashboard.jsx';
import Details from './Details.jsx';
import Login from './Login.jsx';
import Logout from './Logout.jsx';
import LostPassword from './LostPassword.jsx';
import Menu from './Menu.jsx';
import Orders, { ViewOrder } from './Orders.jsx';
import ResetPassword from './ResetPassword.jsx';

/** Everything under /my-account/, at the same addresses WooCommerce used. */
export default function Account() {
  usePageTitle(useLocation().pathname.includes('/lost-password') ? 'Lost password' : 'My account');
  const { user, ready } = useAuth();
  useBodyClass(user ? 'woocommerce-account woocommerce-page logged-in' : 'woocommerce-account woocommerce-page');

  // Signed out, every private address shows the login form, and after logging in you are where you wanted to be.
  const own = (page) => (user ? <><Menu />{page}</> : <Login />);

  return (
    <main className="bkacc" data-clarity-mask="true">
      <BackLink />
      <h1 className="screen-reader-text">My account</h1>
      <div className="woocommerce">
        {!ready ? (
          <p role="status">Loading…</p>
        ) : (
          <Routes>
            <Route index element={own(<Dashboard />)} />
            <Route path="lost-password" element={<LostPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route path="orders" element={own(<Orders />)} />
            <Route path="view-order/:number" element={own(<ViewOrder />)} />
            <Route path="edit-address" element={own(<Addresses />)} />
            <Route path="edit-address/:kind" element={own(<EditAddress />)} />
            <Route path="edit-account" element={own(<Details />)} />
            <Route path="customer-logout" element={<Logout />} />
            <Route path="*" element={own(<Dashboard />)} />
          </Routes>
        )}
      </div>
    </main>
  );
}
