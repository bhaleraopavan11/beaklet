import { inr2 } from '../../lib/format.js';

export const STATUS_LABELS = {
  pending: 'Pending payment',
  processing: 'Processing',
  completed: 'Completed',
  on_hold: 'On hold',
  pre_ordered: 'Pre-ordered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  failed: 'Failed',
};
export const PAY_LABELS = { razorpay: 'Pay by Razorpay', cod: 'Cash on Delivery' };
/** Orders brought over from the old shop may name another gateway. */
export const payLabel = (order) => (order.gateway ? `Online (${order.gateway})` : PAY_LABELS[order.paymentMethod] || order.paymentMethod);

export const orderDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

function Address({ title, address, email }) {
  if (!address) return null;
  const a = address;
  const lines = [
    a.name || [a.firstName, a.lastName].filter(Boolean).join(' '),
    a.line1,
    a.line2,
    [a.city, a.pincode].filter(Boolean).join(' '),
    a.state,
    a.phone,
    email,
  ].filter(Boolean);
  return (
    <section>
      <h2>{title}</h2>
      <address>{lines.map((l, i) => <span key={i}>{l}</span>)}</address>
    </section>
  );
}

/** Items, money and addresses of one order. Used by the thank-you page and by "My account". */
export default function OrderDetails({ order }) {
  const lines = order.lines || order.items || [];
  const tax = order.tax || {};
  const rows = [
    ['Subtotal', order.subtotalPaise],
    order.giftWrapPaise > 0 && ['Gift wrapping', order.giftWrapPaise],
    order.discountPaise > 0 && [`Discount${order.coupon?.code ? ` (${order.coupon.code})` : ''}`, -order.discountPaise],
    ['Shipping', order.shippingPaise],
  ].filter(Boolean);
  const money = (v) => (v < 0 ? `-${inr2(-v)}` : inr2(v));
  const taxText = tax.igstPaise
    ? `includes ${inr2(tax.igstPaise)} IGST`
    : tax.cgstPaise
      ? `includes ${inr2(tax.cgstPaise)} CGST, ${inr2(tax.sgstPaise)} SGST`
      : '';
  const refunded = (order.refunds || []).reduce((n, r) => n + (r.amountPaise || 0), 0);
  const shipment = order.shipment || {};

  return (
    <>
      <h2 className="bkord__h">Order details</h2>
      <table className="bkord__table">
        <thead>
          <tr><th scope="col">Product</th><th scope="col">Total</th></tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                {l.name} <strong>× {l.quantity}</strong>
                <small>
                  {[l.nib && `${l.nib} nib`, l.giftWrap && 'Gift wrapped', l.inGiftBox && 'In a gift box', l.giftNote && `Note: ${l.giftNote}`]
                    .filter(Boolean).join(' · ')}
                </small>
              </td>
              <td>{inr2((l.unitPricePaise || 0) * l.quantity)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {rows.map(([label, value]) => (
            <tr key={label}><th scope="row">{label}</th><td>{label === 'Shipping' && !value ? 'Free shipping' : money(value || 0)}</td></tr>
          ))}
          <tr><th scope="row">Total</th><td><strong>{inr2(order.totalPaise)}</strong>{taxText && <small>{taxText}</small>}</td></tr>
          {refunded > 0 && <tr><th scope="row">Refunded</th><td>-{inr2(refunded)}</td></tr>}
          {order.paymentMethod && <tr><th scope="row">Payment method</th><td>{payLabel(order)}</td></tr>}
          {order.note && <tr><th scope="row">Note</th><td>{order.note}</td></tr>}
        </tfoot>
      </table>

      {(shipment.trackingNumber || shipment.trackingUrl) && (
        <p className="bkord__track">
          Sent with {shipment.courier || 'our courier'}. Tracking number: {shipment.trackingNumber || '—'}{' '}
          {/^https?:\/\//i.test(shipment.trackingUrl || '') && (
            <a href={shipment.trackingUrl} target="_blank" rel="noreferrer">Track your parcel</a>
          )}
        </p>
      )}

      <div className="bkord__addresses">
        <Address title="Billing address" address={order.billing?.line1 ? order.billing : order.shipping} email={order.customer?.email} />
        <Address title="Shipping address" address={order.shipping} />
      </div>
    </>
  );
}
