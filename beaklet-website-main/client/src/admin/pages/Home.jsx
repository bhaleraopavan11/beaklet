import { Link } from 'react-router-dom';
import { adminApi, idOf } from '../adminApi.js';
import { money, plural } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { Loaded, PageHead, Panel } from '../ui.jsx';
import SalesChart from './SalesChart.jsx';

export default function Home() {
  const state = useLoad(adminApi.summary);
  return (
    <>
      <PageHead title="Home" />
      <Loaded state={state} rows={6}>
        {(s) => <Summary s={s} />}
      </Loaded>
    </>
  );
}

function Summary({ s }) {
  const count = (status) => s.statusCounts?.[status] || 0;
  // Only the things that are waiting for the owner, most urgent first.
  const todo = [
    { n: count('processing'), to: '/admin/orders?status=processing', text: (n) => `${plural(n, 'order')} to send` },
    { n: count('on_hold'), to: '/admin/orders?status=on_hold', text: (n) => `${plural(n, 'order')} on hold` },
    { n: s.newMessages, to: '/admin/messages', text: (n) => `${plural(n, 'new message')}` },
    { n: s.pendingReviews, to: '/admin/reviews?status=pending', text: (n) => `${plural(n, 'review')} waiting for your OK` },
    { n: count('pre_ordered'), to: '/admin/orders?status=pre_ordered', text: (n) => `${plural(n, 'pre-order')} to send later` },
  ].filter((t) => t.n > 0);
  const low = s.lowStock || [];
  const top = s.topProduct;

  return (
    <div className="bka-home">
      <section className="bka-hero" aria-label="This month">
        <p>Sales this month</p>
        <strong>{money(s.netSalesMonthPaise)}</strong>
        <p>
          {plural(s.ordersMonth || 0, 'order')}, after refunds
          {top?.name ? `. Best seller: ${top.name} (${top.quantity} sold)` : ''}
        </p>
      </section>

      <Panel title="Waiting for you">
        {todo.length ? (
          <ul className="bka-links">
            {todo.map((t) => (
              <li key={t.to}>
                <Link to={t.to}>
                  {t.text(t.n)}
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="bka-muted">Nothing is waiting. New orders and messages show up here.</p>
        )}
      </Panel>

      <Panel title="Sales, last 30 days" className="bka-wide">
        <SalesChart days={s.salesByDay || []} />
      </Panel>

      <Panel title="Running low" className="bka-wide">
        {low.length ? (
          <ul className="bka-links">
            {low.map((p) => (
              <li key={idOf(p) || p.slug}>
                <Link to={`/admin/products/${idOf(p)}`}>
                  {p.name}
                  <span className={p.stock > 0 ? '' : 'bka-status bka-tone-bad'}>{p.stock > 0 ? `${p.stock} left` : 'Sold out'}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="bka-muted">No product is running low. Only products with stock counting switched on appear here.</p>
        )}
      </Panel>
    </div>
  );
}
