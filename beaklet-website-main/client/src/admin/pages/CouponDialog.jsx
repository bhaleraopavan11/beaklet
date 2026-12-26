import { useState } from 'react';
import { adminApi, idOf } from '../adminApi.js';
import { dateInput } from '../lib/format.js';
import { Button, Check, Dialog, Field } from '../ui.jsx';

export default function CouponDialog({ coupon, onClose, onSaved }) {
  const id = idOf(coupon);
  const start = {
    code: coupon.code || '',
    percent: String(coupon.percent ?? ''),
    active: coupon.active ?? true,
    expiresAt: dateInput(coupon.expiresAt),
    perCustomer: String(coupon.perCustomer ?? 1),
    group: coupon.group || '',
    description: coupon.description || '',
  };
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(start);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const close = () => (!dirty || window.confirm('Close without saving your changes?')) && onClose();

  const submit = async (e) => {
    e.preventDefault();
    const problems = {};
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(form.code.trim())) problems.code = 'Use 3 to 40 letters or numbers, no spaces';
    if (!(Number(form.percent) > 0 && Number(form.percent) <= 100)) problems.percent = 'Type a number from 1 to 100';
    if (!(Number(form.perCustomer) >= 1)) problems.perCustomer = 'Type 1 or more';
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const body = {
      code: form.code.trim().toUpperCase(),
      percent: Number(form.percent),
      active: form.active,
      // The code works up to the end of the chosen day.
      expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
      perCustomer: Number(form.perCustomer),
      group: form.group.trim().toUpperCase(),
      description: form.description.trim(),
    };
    setBusy(true);
    try {
      await (id ? adminApi.put('coupons', id, body) : adminApi.create('coupons', body));
      onSaved();
    } catch (err) {
      setErrors({ ...err.fields, form: err.message });
      setBusy(false);
    }
  };

  const input = (key, label, hint, props) => (
    <Field label={label} hint={hint} error={errors[key]}>
      {(p) => <input {...p} {...props} value={form[key]} onChange={(e) => set(key, e.target.value)} />}
    </Field>
  );

  return (
    <Dialog
      title={id ? `Edit ${coupon.code}` : 'Add a discount code'}
      onClose={close}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" form="bka-coupon" kind="primary" busy={busy}>
            Save code
          </Button>
        </>
      }
    >
      <form id="bka-coupon" onSubmit={submit} noValidate>
        {errors.form && (
          <p className="bka-banner bka-banner-bad" role="alert">
            {errors.form}
          </p>
        )}
        {input('code', 'Code', 'What the customer types, for example DIWALI10', { autoCapitalize: 'characters' })}
        {input('percent', 'Percent off', 'For example 10', { inputMode: 'numeric' })}
        {input('expiresAt', 'Last day it works', 'Leave empty for no end date', { type: 'date' })}
        {input('perCustomer', 'Times one customer can use it', undefined, { inputMode: 'numeric' })}
        {input('group', 'Shared group (optional)', 'A customer can use only one code from the same group')}
        {input('description', 'Note for yourself (optional)')}
        <Check label="Code is switched on" checked={form.active} onChange={(v) => set('active', v)} />
      </form>
    </Dialog>
  );
}
