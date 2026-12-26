import { useState } from 'react';
import { adminApi } from '../adminApi.js';
import { useLoad, useUnsaved } from '../lib/hooks.js';
import { Button, Check, Field, Loaded, PageHead, Panel, useToast } from '../ui.jsx';

const unwrap = (d) => d?.settings || d;

export default function Settings() {
  const state = useLoad(() => adminApi.getSettings().then(unwrap));
  return (
    <>
      <PageHead title="Settings" />
      <Loaded state={state}>{(settings) => <SettingsForm settings={settings} />}</Loaded>
    </>
  );
}

const toForm = (s) => ({
  storeName: s.storeName || '',
  storeEmail: s.storeEmail || '',
  phone: s.phone || '',
  address: (s.address || []).join('\n'),
  gstin: s.gstin || '',
  codEnabled: !!s.codEnabled,
  freeShippingLabel: s.freeShippingLabel || '',
  unpaidMinutes: String(s.unpaidMinutes ?? 60),
  cartReminders: !!s.cartReminders,
});

function SettingsForm({ settings }) {
  const [saved, setSaved] = useState(() => toForm(settings));
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsaved(dirty);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const input = (key, label, hint, props) => (
    <Field label={label} hint={hint} error={errors[key]}>
      {(p) => <input {...p} {...props} value={form[key]} onChange={(e) => set(key, e.target.value)} />}
    </Field>
  );

  const submit = async (e) => {
    e.preventDefault();
    const problems = {};
    if (!form.storeName.trim()) problems.storeName = 'Type the shop name';
    if (!/^\S+@\S+\.\S+$/.test(form.storeEmail.trim())) problems.storeEmail = 'Type a full email address';
    if (!/^\d+$/.test(form.unpaidMinutes.trim()) || Number(form.unpaidMinutes) < 15 || Number(form.unpaidMinutes) > 10080) problems.unpaidMinutes = 'Type a number from 15 to 10080';
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    try {
      const next = await adminApi.saveSettings({
        ...form,
        address: form.address.split('\n').map((l) => l.trim()).filter(Boolean),
        unpaidMinutes: Number(form.unpaidMinutes),
      });
      const data = unwrap(next);
      const fresh = data?.storeName ? toForm(data) : form;
      setSaved(fresh);
      setForm(fresh);
      toast('Settings saved');
    } catch (err) {
      setErrors({ ...err.fields, form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="bka-narrow">
      <Panel title="Your shop">
        {input('storeName', 'Shop name')}
        {input('storeEmail', 'Shop email', 'New orders and messages are sent here', { type: 'email' })}
        {input('phone', 'Phone', undefined, { type: 'tel' })}
        <Field label="Address" hint="One line per row. Printed on invoices.">
          {(p) => <textarea {...p} rows={4} value={form.address} onChange={(e) => set('address', e.target.value)} />}
        </Field>
        {input('gstin', 'GST number (GSTIN)', 'Printed on invoices')}
      </Panel>
      <Panel title="Checkout">
        <Check label="Allow cash on delivery" checked={form.codEnabled} onChange={(v) => set('codEnabled', v)} />
        {input('freeShippingLabel', 'Shipping words', 'Shown at checkout, for example Free shipping')}
        {input('unpaidMinutes', 'Cancel unpaid online orders after (minutes)', 'The stock goes back on sale', { inputMode: 'numeric' })}
        <Check label="Email a reminder to people who leave checkout" checked={form.cartReminders} onChange={(v) => set('cartReminders', v)} />
      </Panel>
      <div className="bka-savebar">
        <span role="status" className={errors.form ? 'bka-error-text' : 'bka-muted'}>
          {errors.form || (dirty ? 'You have unsaved changes' : 'All changes saved')}
        </span>
        <span className="bka-row">
          {dirty && (
            <Button
              onClick={() => {
                setForm(saved);
                setErrors({});
              }}
            >
              Undo changes
            </Button>
          )}
          <Button type="submit" kind="primary" busy={busy} disabled={!dirty}>
            Save settings
          </Button>
        </span>
      </div>
    </form>
  );
}
