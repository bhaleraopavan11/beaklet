import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import OrderDetails, { STATUS_LABELS, orderDate } from '../../components/account/OrderDetails.jsx';
import { useOrder } from '../../components/account/useOrder.js';
import { api } from '../../lib/api.js';
import { inr2 } from '../../lib/format.js';

export default function Orders() {
  const [state, setState] = useState({ items: null, error: '' });
  useEffect(() => {
    let stale = false;
    api
      .myOrders()
      .then((r) => !stale && setState({ items: r.items || r, error: '' }))
      .catch((e) => !stale && setState({ items: null, error: e.message }));
    return () => {
      stale = true;
    };
  }, []);
  const { items, error } = state;

  return (
    <div className="woocommerce-MyAccount-content">
      {error && <div className="woocommerce-error" role="alert">{error}</div>}
      {!items && !error && <p role="status">Loading your orders…</p>}
      {items && !items.length && (
        <div className="woocommerce-info">
          <Link className="button" to="/shop/">Browse products</Link>
          No order has been made yet.
        </div>
      )}
      {items?.length > 0 && (
        <table className="woocommerce-orders-table shop_table">
          <thead>
            <tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Total</th><th scope="col">Actions</th></tr>
          </thead>
          <tbody>
            {items.map((o) => {
              const count = (o.lines || []).reduce((n, l) => n + l.quantity, 0);
              return (
                <tr key={o.number}>
                  <th scope="row"><Link to={`/my-account/view-order/${o.number}/`}>#{o.number}</Link></th>
                  <td>{orderDate(o.createdAt)}</td>
                  <td>{STATUS_LABELS[o.status] || o.status}</td>
                  <td>{inr2(o.totalPaise)} for {count} {count === 1 ? 'item' : 'items'}</td>
                  <td><Link className="button" to={`/my-account/view-order/${o.number}/`} aria-label={`View order ${o.number}`}>View</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function ViewOrder() {
  const { number } = useParams();
  const { order, error } = useOrder(number, '');
  return (
    <div className="woocommerce-MyAccount-content bkord">
      {error && <div className="woocommerce-error" role="alert">{error}</div>}
      {!order && !error && <p role="status">Loading your order…</p>}
      {order && (
        <>
          <p>
            Order <strong>#{order.number}</strong> was placed on <strong>{orderDate(order.createdAt)}</strong> and is currently{' '}
            <strong>{STATUS_LABELS[order.status] || order.status}</strong>.
          </p>
          {order.notes?.length > 0 && (
            <>
              <h2>Order updates</h2>
              {order.notes.map((n, i) => <p key={i}>{orderDate(n.at)}: {n.text}</p>)}
            </>
          )}
          <OrderDetails order={order} />
          <p><a href={api.invoiceUrl(number)} target="_blank" rel="noreferrer">Download invoice (PDF)</a></p>
        </>
      )}
    </div>
  );
}
