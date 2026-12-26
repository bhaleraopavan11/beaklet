// The back office. Add it in App.jsx as: <Route path="admin/*" element={<AdminApp />} />, outside the shop layout.
import { useCallback, useEffect, useState } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { adminApi, MFA_NEEDED, SIGNED_OUT } from './adminApi.js';
import Shell from './Shell.jsx';
import SignIn from './SignIn.jsx';
import Home from './pages/Home.jsx';
import Orders from './pages/Orders.jsx';
import Order from './pages/Order.jsx';
import Products from './pages/Products.jsx';
import ProductEdit from './pages/ProductEdit.jsx';
import Coupons from './pages/Coupons.jsx';
import Customers from './pages/Customers.jsx';
import Customer from './pages/Customer.jsx';
import Reviews from './pages/Reviews.jsx';
import Messages from './pages/Messages.jsx';
import Newsletter from './pages/Newsletter.jsx';
import Carts from './pages/Carts.jsx';
import Settings from './pages/Settings.jsx';
import Security from './pages/Security.jsx';
import Activity from './pages/Activity.jsx';
import { Empty, ErrorState, Loading, PageHead, ToastContext } from './ui.jsx';
import './admin.css';

export default function AdminApp() {
  const [auth, setAuth] = useState({ user: undefined, error: null }); // undefined = still checking
  const [toast, setToast] = useState(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const setUp = () => navigate('/admin/security', { replace: true });
    window.addEventListener(MFA_NEEDED, setUp);
    return () => window.removeEventListener(MFA_NEEDED, setUp);
  }, [navigate]);
  const check = useCallback(() => {
    setAuth({ user: undefined, error: null });
    adminApi.me().then(
      ({ user }) => setAuth({ user, error: null }),
      (error) => setAuth({ user: error.status === 401 ? null : undefined, error: error.status === 401 ? null : error })
    );
  }, []);

  useEffect(() => {
    check();
    const signedOut = () => setAuth({ user: null, error: null });
    window.addEventListener(SIGNED_OUT, signedOut);
    return () => window.removeEventListener(SIGNED_OUT, signedOut);
  }, [check]);

  // Braces matter: newer Chrome returns a promise from scrollTo, which React would try to call later.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  const showToast = useCallback((text) => setToast({ text, at: Date.now() }), []);

  const signOut = async () => {
    await adminApi.logout().catch(() => {});
    setAuth({ user: null, error: null });
  };

  let screen;
  if (auth.error) screen = <ErrorState error={auth.error} onRetry={check} />;
  else if (auth.user === undefined) screen = <Loading what="Checking who you are" />;
  else if (auth.user?.role !== 'admin') screen = <SignIn user={auth.user} onUser={(user) => setAuth({ user, error: null })} onSignOut={signOut} />;
  else {
    screen = (
      <Shell user={auth.user} onSignOut={signOut}>
        <Routes>
          <Route index element={<Home />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:number" element={<Order />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductEdit />} />
          <Route path="discounts" element={<Coupons />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:id" element={<Customer />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="messages" element={<Messages />} />
          <Route path="newsletter" element={<Newsletter />} />
          <Route path="carts" element={<Carts />} />
          <Route path="settings" element={<Settings />} />
          <Route path="security" element={<Security />} />
          <Route path="activity" element={<Activity />} />
          <Route
            path="*"
            element={
              <>
                <PageHead title="Page not found" />
                <Empty>There is nothing at this address. Pick a page from the menu.</Empty>
              </>
            }
          />
        </Routes>
      </Shell>
    );
  }

  return (
    <ToastContext.Provider value={showToast}>
      <div className="bka" data-clarity-mask="true">
        {screen}
        <div className="bka-toast-slot" role="status">
          {toast && <p className="bka-toast">{toast.text}</p>}
        </div>
      </div>
    </ToastContext.Provider>
  );
}
