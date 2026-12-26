import { useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import OrderDetails, { STATUS_LABELS, orderDate, payLabel } from '../components/account/OrderDetails.jsx';
import { useOrder } from '../components/account/useOrder.js';
import { orderToken, saveOrderToken } from '../components/checkout/orderStore.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { api } from '../lib/api.js';
import { inr2 } from '../lib/format.js';
import '../styles/pages/checkout.css';
import '../styles/pages/account.css';

// Heading and message for orders that are not simply "received".
const MESSAGES = {
  pending: [
    'Order saved, waiting for payment',
    'We have not received the payment yet. If money has left your account, you will get an email once it is confirmed.',
  ],
  on_hold: ['Order on hold', 'We have your order and need to check something before it goes ahead. We will be in touch.'],
  failed: ['Payment did not go through', 'This order was not completed because the payment failed. You can order again from your cart.'],
  cancelled: ['Order cancelled', 'This order has been cancelled. If money has left your account, please write to us.'],
  refunded: ['Order refunded', 'This order has been refunded.'],
};
/** Thank-you page. Works after a reload, and from the "View your order" link in emails (?token=). */
export default function OrderPlaced() {
  usePageTitle('Order received');
  useBodyClass('woocommerce-checkout woocommerce-page');
  const { number } = useParams();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const linkToken = params.get('token') || '';
  const token = linkToken || orderToken(number);
  const { order, error } = useOrder(number, token);

  useEffect(() => {
    if (!linkToken) return;
    saveOrderToken(number, linkToken);
    // Take the private key out of the address once it is remembered, so it cannot be shared by accident
    // or read by the analytics tools. If this browser blocks storage, the key has to stay.
    if (orderToken(number) === linkToken) navigate(`/order-placed/${encodeURIComponent(number)}/`, { replace: true, state });
  }, [number, linkToken, navigate, state]);

  const [heading, message] = MESSAGES[order?.status] || ['Order received', 'Thank you. Your order has been received.'];

  return (
    <main className="bkord bkord--placed" data-clarity-mask="true">
      <h1>{order ? heading : `Order ${number}`}</h1>
      {!order && !error && <p role="status">Loading your order…</p>}
      {error && (
        <p role="alert">
          {error} {!user && <Link to="/my-account/">Log in</Link>} to see this order, or open the link in your order email.
        </p>
      )}
      {order && (
        <>
          <p>
            {state?.confirming && order.status === 'pending'
              ? 'Your payment went through and we are still confirming it. You will get an email shortly; please do not pay again.'
              : message}
          </p>
          <ul className="bkord__overview">
            <li>Order number<strong>{order.number || number}</strong></li>
            {order.createdAt && <li>Date<strong>{orderDate(order.createdAt)}</strong></li>}
            <li>Status<strong>{STATUS_LABELS[order.status] || order.status}</strong></li>
            <li>Total<strong>{inr2(order.totalPaise)}</strong></li>
            {order.paymentMethod && <li>Payment method<strong>{payLabel(order)}</strong></li>}
          </ul>
          <OrderDetails order={order} />
          <div className="bkord__links">
            <Link className="bkco-btn" to="/shop/">Continue exploring</Link>
            {/* a plain link: the file comes from the API, not from a page of this app */}
            {order.invoiceNumber && <a href={api.invoiceUrl(number, token)} target="_blank" rel="noreferrer">Download invoice (PDF)</a>}
          </div>
        </>
      )}
    </main>
  );
}
