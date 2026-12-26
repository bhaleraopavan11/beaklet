import { useEffect, useState } from 'react';
import { adminApi } from '../adminApi.js';
import { money, paiseToRupees, rupeesToPaise } from '../lib/format.js';
import { useUnsaved } from '../lib/hooks.js';
import { NEXT_STATUSES, ORDER_STATUS } from '../lib/status.js';
import { Button, Confirm, Field, Panel, useToast } from '../ui.jsx';
import { orderCustomer } from './Orders.jsx';

// What the customer is emailed when the status becomes this (see the shop rules).
const EMAILS = {
  completed: 'The customer gets an email saying the order is on its way.',
  cancelled: 'The customer gets an email saying the order is cancelled. The items go back into stock.',
  failed: 'The shop gets an email that the payment failed. The items go back into stock.',
};

export function StatusPanel({ order, onChange }) {
  const [status, setStatus] = useState(order.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState('');
  const toast = useToast();
  useEffect(() => setStatus(order.status), [order.status]);
  const changed = status !== order.status;
  const next = NEXT_STATUSES[order.status] || [];

  const save = async () => {
    const next = await adminApi.patch('orders', order.number, { status });
    toast(`Status changed to “${ORDER_STATUS[status].label}”`);
    onChange(next?.order || next);
  };
  // Online orders that were never paid must not be sent by mistake.
  const unpaid = order.paymentMethod === 'razorpay' && !order.payment?.paidAt && order.totalPaise > 0;
  const click = async () => {
    setError('');
    if (status === 'cancelled') return setAsking('cancel');
    if (unpaid && ['processing', 'pre_ordered', 'completed'].includes(status)) return setAsking('unpaid');
    setBusy(true);
    try {
      await save();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Status">
      {!next.length ? (
        <p className="bka-muted">This order is {(ORDER_STATUS[order.status]?.label || order.status).toLowerCase()}. Its status cannot be changed.</p>
      ) : (
        <Field label="Order status" hint={changed ? EMAILS[status] : undefined} error={error}>
          {(p) => (
            <select {...p} value={status} onChange={(e) => setStatus(e.target.value)}>
              {[order.status, ...next].map((key) => (
                <option key={key} value={key}>
                  {ORDER_STATUS[key]?.label || key}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      {next.length > 0 && (
        <Button kind={changed ? 'primary' : 'plain'} disabled={!changed} busy={busy} onClick={click}>
          Change status
        </Button>
      )}
      {asking === 'cancel' && (
        <Confirm title={`Cancel order ${order.number}?`} action="Cancel this order" onConfirm={save} onClose={() => setAsking('')}>
          <p>{EMAILS.cancelled}</p>
          <p>Cancelling does not send money back. Use Refund for that.</p>
        </Confirm>
      )}
      {asking === 'unpaid' && (
        <Confirm title={`Order ${order.number} is not paid`} action="Continue anyway" onConfirm={save} onClose={() => setAsking('')}>
          <p>No online payment has been recorded for this order. Check Razorpay before sending anything.</p>
          <p>The customer may be emailed that the order is going ahead.</p>
        </Confirm>
      )}
    </Panel>
  );
}

export function TrackingPanel({ order, onChange }) {
  const saved = order.shipment || {};
  const [form, setForm] = useState({ courier: saved.courier || '', trackingNumber: saved.trackingNumber || '', trackingUrl: saved.trackingUrl || '' });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const toast = useToast();
  const dirty = ['courier', 'trackingNumber', 'trackingUrl'].some((k) => form[k].trim() !== (saved[k] || ''));
  useUnsaved(dirty);
  const input = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    if (form.trackingUrl && !/^https?:\/\//i.test(form.trackingUrl.trim())) {
      return setErrors({ trackingUrl: 'Paste the full link, starting with https://' });
    }
    setBusy(true);
    setErrors({});
    try {
      const next = await adminApi.patch('orders', order.number, {
        courier: form.courier.trim(),
        trackingNumber: form.trackingNumber.trim(),
        trackingUrl: form.trackingUrl.trim(),
      });
      toast('Tracking saved');
      onChange(next?.order || next);
    } catch (err) {
      setErrors({ ...err.fields, form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Parcel tracking">
      <form onSubmit={submit} noValidate>
        <Field label="Courier company" error={errors.courier}>
          {(p) => <input {...p} {...input('courier')} placeholder="Delhivery" />}
        </Field>
        <Field label="Tracking number" error={errors.trackingNumber}>
          {(p) => <input {...p} {...input('trackingNumber')} />}
        </Field>
        <Field label="Tracking link" error={errors.trackingUrl}>
          {(p) => <input {...p} {...input('trackingUrl')} type="url" placeholder="https://" />}
        </Field>
        {errors.form && (
          <p className="bka-error-text" role="alert">
            {errors.form}
          </p>
        )}
        <Button type="submit" kind={dirty ? 'primary' : 'plain'} disabled={!dirty} busy={busy}>
          Save tracking
        </Button>
      </form>
    </Panel>
  );
}

export function RefundPanel({ order, onChange }) {
  const left = order.totalPaise - (order.refundedPaise || 0);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null); // amount in paise, once checked
  const toast = useToast();
  // Only online payments can be sent back automatically; anything else the owner pays back by hand.
  const byHand = !(order.paymentMethod === 'razorpay' && /^pay_/.test(order.payment?.providerPaymentId || ''));
  // Asked for, but Razorpay never answered clearly.
  const unsure = (order.refunds || []).filter((r) => r.unconfirmed);

  // Nothing was ever paid, or all of it has gone back already.
  if (!order.payment?.paidAt || (left <= 0 && !unsure.length)) return null;

  const checkOne = async (refundId) => {
    setError('');
    try {
      const next = await adminApi.checkRefund(order.number, refundId);
      onChange(next?.order || next);
    } catch (e) {
      setError(e.message);
    }
  };

  const review = (e) => {
    e.preventDefault();
    const paise = rupeesToPaise(amount);
    if (!paise) return setError('Type an amount in rupees, for example 500 or 499.50');
    if (paise > left) return setError(`The most you can refund is ${money(left)}`);
    setError('');
    setConfirm(paise);
  };

  const refund = async () => {
    let next;
    try {
      next = await adminApi.refund(order.number, { amountPaise: confirm, reason: reason.trim() });
    } catch (e) {
      onChange(); // it may now be listed as unconfirmed
      throw e;
    }
    toast(`Refunded ${money(confirm)}`);
    setOpen(false);
    onChange(next?.order || next);
  };

  return (
    <Panel title="Refund">
      {unsure.map((r) => (
        <div key={r._id}>
          <p className="bka-error-text">
            The refund of {money(r.amountPaise)} is not confirmed. Do not send it again before checking.
          </p>
          <Button onClick={() => checkOne(r._id)}>Check with Razorpay</Button>
        </div>
      ))}
      {!open && error && (
        <p className="bka-error-text" role="alert">
          {error}
        </p>
      )}
      {left <= 0 ? null : !open ? (
        <Button
          onClick={() => {
            setAmount(paiseToRupees(left));
            setOpen(true);
          }}
        >
          Refund money…
        </Button>
      ) : (
        <form onSubmit={review} noValidate>
          <Field label="Amount in rupees" hint={`Up to ${money(left)}`} error={error}>
            {(p) => <input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}
          </Field>
          <Field label="Reason" hint="Kept in the order history">
            {(p) => <input {...p} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          <div className="bka-row">
            <Button type="submit">Continue</Button>
            <Button onClick={() => setOpen(false)}>Never mind</Button>
          </div>
        </form>
      )}
      {confirm != null && (
        <Confirm title={`Refund ${money(confirm)} to ${orderCustomer(order)}?`} action={`Refund ${money(confirm)}`} onConfirm={refund} onClose={() => setConfirm(null)}>
          <p>
            {byHand
              ? 'This was not paid online, so the shop only records it. You give the money back yourself.'
              : 'Razorpay sends the money back to how the customer paid.'}{' '}
            The customer gets an email.{' '}
            This cannot be undone.
          </p>
        </Confirm>
      )}
    </Panel>
  );
}
