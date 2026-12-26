import { useState } from 'react';
import { adminApi } from '../adminApi.js';
import { dateTime, money } from '../lib/format.js';
import { useUnsaved } from '../lib/hooks.js';
import { Button, Check, Field, Panel, useToast } from '../ui.jsx';

/** Notes, refunds and dispatch in one list, newest first. */
function events(o) {
  return [
    { at: o.createdAt, text: 'Order placed' },
    o.payment?.paidAt && { at: o.payment.paidAt, text: 'Payment received' },
    o.shipment?.shippedAt && {
      at: o.shipment.shippedAt,
      text: ['Sent', o.shipment.courier, o.shipment.trackingNumber].filter(Boolean).join(', '),
    },
    ...(o.refunds || []).map((r) => ({ at: r.at || r.createdAt, text: `Refunded ${money(r.amountPaise)}${r.reason ? `: ${r.reason}` : ''}` })),
    // The server also writes a note for each refund; the line above already says it, with the reason.
    ...(o.notes || [])
      .filter((n) => !n.text?.startsWith('Refund of Rs.'))
      .map((n) => ({ at: n.at, text: n.text, who: n.author, emailed: n.emailedCustomer })),
  ]
    .filter(Boolean)
    .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
}

export function History({ order, onChange }) {
  const [text, setText] = useState('');
  const [emailCustomer, setEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  useUnsaved(!!text.trim());

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return setError('Write the note first');
    setBusy(true);
    setError('');
    try {
      const next = await adminApi.addNote(order.number, { text: text.trim(), emailCustomer });
      toast(emailCustomer ? 'Note saved and emailed to the customer' : 'Note saved');
      setText('');
      setEmail(false);
      onChange(next?.order || next);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="History and notes">
      <form onSubmit={submit} noValidate>
        <Field label="Add a note" hint="Only you can see it, unless you tick the box below." error={error}>
          {(p) => <textarea {...p} rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />}
        </Field>
        <Check label="Email this note to the customer" checked={emailCustomer} onChange={setEmail} />
        <Button type="submit" busy={busy}>
          {emailCustomer ? 'Save and email note' : 'Save note'}
        </Button>
      </form>
      <ol className="bka-timeline">
        {events(order).map((e, i) => (
          <li key={i}>
            <p className="bka-pre">{e.text}</p>
            <small>
              {dateTime(e.at)}
              {e.who ? ` · ${e.who}` : ''}
              {e.emailed ? ' · emailed to customer' : ''}
            </small>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
