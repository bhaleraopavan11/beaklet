// Everything about one order, with the things you can do to it.
import { useParams } from 'react-router-dom';
import { adminApi } from '../adminApi.js';
import { dateTime, fullName, money } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';
import { ORDER_STATUS, PAYMENT } from '../lib/status.js';
import { Loaded, PageHead, Panel, Status } from '../ui.jsx';
import { History } from './OrderNotes.jsx';
import { RefundPanel, StatusPanel, TrackingPanel } from './OrderActions.jsx';
import { orderCustomer } from './Orders.jsx';
import { boxNumbers } from '../../lib/giftBox.js';

/** The server may answer with the order itself or { order }. */
export const unwrapOrder = (data) => data?.order || data;

export default function Order() {
  const { number } = useParams();
  const state = useLoad(() => adminApi.get('orders', number).then(unwrapOrder), number);
  return (
    <Loaded state={state} rows={8}>
      {(order) => <OrderView order={order} onChange={(next) => (next?.number ? state.setData(next) : state.reload())} />}
    </Loaded>
  );
}

function Address({ a }) {
  if (!a) return <p className="bka-muted">Not given</p>;
  return (
    <address>
      {fullName(a)}
      <br />
      {a.line1}
      {a.line2 ? `, ${a.line2}` : ''}
      <br />
      {a.city}, {a.state} {a.pincode}
      {a.phone && (
        <>
          <br />
          <a href={`tel:${a.phone}`}>{a.phone}</a>
        </>
      )}
    </address>
  );
}

function Items({ lines }) {
  const boxes = boxNumbers(lines); // which pens are packed together, and whose note is whose
  return (
    <ul className="bka-lines">
      {lines.map((l, i) => (
        <li key={i}>
          <div>
            <span className="bka-strong">{l.name}</span>
            <small>{[l.nib && `${l.nib} nib`, l.sku, l.inGiftBox && `Gift box ${boxes[i]}`, l.giftWrap && 'Gift wrap'].filter(Boolean).join(' · ')}</small>
            {l.giftNote && <q>{l.giftNote}</q>}
          </div>
          <span>
            {l.quantity} × {money(l.unitPricePaise)}
          </span>
          <strong>{money(l.quantity * l.unitPricePaise)}</strong>
        </li>
      ))}
    </ul>
  );
}

function Money({ o }) {
  const refunded = o.refundedPaise || 0;
  const rows = [
    ['Items', o.subtotalPaise],
    o.giftWrapPaise ? ['Gift wrap', o.giftWrapPaise] : null,
    o.discountPaise ? [`Discount${o.coupon?.code ? ` (code ${o.coupon.code}${o.coupon.percent ? `, ${o.coupon.percent}%` : ''})` : ''}`, -o.discountPaise] : null,
    ['Shipping', o.shippingPaise || 0],
  ].filter(Boolean);
  const tax = [
    ['CGST 9%', o.tax?.cgstPaise],
    ['SGST 9%', o.tax?.sgstPaise],
    ['IGST 18%', o.tax?.igstPaise],
  ].filter(([, v]) => v > 0);
  return (
    <dl className="bka-money">
      {rows.map(([label, v]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{money(v)}</dd>
        </div>
      ))}
      <div className="bka-total">
        <dt>Total</dt>
        <dd>{money(o.totalPaise)}</dd>
      </div>
      {tax.map(([label, v]) => (
        <div key={label} className="bka-muted">
          <dt>Includes {label}</dt>
          <dd>{money(v)}</dd>
        </div>
      ))}
      {refunded > 0 && (
        <div>
          <dt>Refunded</dt>
          <dd>{money(-refunded)}</dd>
        </div>
      )}
    </dl>
  );
}

function paymentState(o) {
  if (o.payment?.paidAt) return 'paid';
  if (o.totalPaise === 0) return 'nothing to pay';
  return o.paymentMethod === 'cod' ? 'to collect on delivery' : 'no payment recorded';
}

function OrderView({ order: o, onChange }) {
  const email = o.customer?.email;
  const provider = o.paymentMethod !== 'cod' && o.payment?.provider;
  const method = provider && !/razorpay/i.test(provider) ? `Online (${provider})` : PAYMENT[o.paymentMethod] || 'payment method not recorded';
  return (
    <>
      <PageHead title={`Order ${o.number}`} back={{ to: '/admin/orders', label: 'All orders' }}>
        <a className="bka-btn bka-btn-plain" href={`/api/orders/${encodeURIComponent(o.number)}/invoice.pdf`} target="_blank" rel="noreferrer">
          Open invoice (PDF)
        </a>
      </PageHead>
      <p className="bka-subhead">
        <Status map={ORDER_STATUS} value={o.status} />
        <span>
          {orderCustomer(o)}, {dateTime(o.createdAt)}, {method}, <strong>{paymentState(o)}</strong>
          {o.isPreOrder ? ', pre-order' : ''}
        </span>
      </p>

      {/* History is its own block so that on a phone the things to do come before it. */}
      <div className="bka-cols bka-order">
        <div>
          <Panel title="What they bought">
            <Items lines={o.lines || []} />
            <Money o={o} />
          </Panel>
          {o.note && (
            <Panel title="Note from the customer">
              <p className="bka-pre">{o.note}</p>
            </Panel>
          )}
        </div>
        <div>
          <StatusPanel order={o} onChange={onChange} />
          <TrackingPanel order={o} onChange={onChange} />
          <Panel title="Customer">
            <p>
              {fullName(o.customer) || orderCustomer(o)}
              <br />
              {email && <a href={`mailto:${email}`}>{email}</a>}
              {o.customer?.phone && (
                <>
                  <br />
                  <a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a>
                </>
              )}
            </p>
            <h3>Deliver to</h3>
            <Address a={o.shipping} />
            {o.billing?.line1 && (
              <>
                <h3>Bill to</h3>
                <Address a={o.billing} />
              </>
            )}
          </Panel>
          <RefundPanel order={o} onChange={onChange} />
        </div>
        <div>
          <History order={o} onChange={onChange} />
        </div>
      </div>
    </>
  );
}
