import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useShop } from '../context/ShopContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { api } from '../lib/api.js';
import '../styles/pages/checkout.css';

/** The "Return to your cart" link in a reminder email: puts the saved items back, then opens checkout. */
export default function RestoreCart() {
  usePageTitle('Your cart');
  const { token } = useParams();
  const navigate = useNavigate();
  const { restoreCart, setCouponCode } = useShop();
  const [error, setError] = useState('');

  useEffect(() => {
    let stale = false;
    api
      .restoreCart(token)
      .then(({ items = [], couponCode }) => {
        if (stale) return;
        restoreCart(items);
        if (couponCode) setCouponCode(couponCode);
        navigate('/checkout/', { replace: true });
      })
      .catch((e) => !stale && setError(e.message));
    return () => {
      stale = true;
    };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="bkco">
      <div className="bkco-empty">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <Link className="bkco-btn" to="/cart/">Go to your cart</Link>
          </>
        ) : (
          <p role="status">Bringing back your cart…</p>
        )}
      </div>
    </main>
  );
}
