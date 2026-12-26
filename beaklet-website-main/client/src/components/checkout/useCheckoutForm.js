import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLocalStorage } from '../../hooks/useLocalStorage.js';
import { api } from '../../lib/api.js';
import { ADDRESS_FIELDS, checkAddress, emptyAddress, fillAddress } from './address.js';
import { isEmail } from './useQuote.js';

/** Order of the fields on screen, used to focus the first mistake. */
const ORDER = ['email', ...ADDRESS_FIELDS.map((f) => `shipping.${f}`), ...ADDRESS_FIELDS.map((f) => `billing.${f}`), 'note'];

export const firstError = (errors) => ORDER.find((k) => errors[k]);

/** The server may name a field "email", "customer.email", "city" or "shipping.city": line them all up with ours. */
export function fromServer(fields) {
  const out = {};
  for (const [key, message] of Object.entries(fields || {})) {
    const plain = key.replace(/^customer\./, '');
    if (ADDRESS_FIELDS.includes(plain)) out[`shipping.${plain}`] = message;
    else out[plain] = message;
  }
  return out;
}

/** Everything the customer types at checkout, filled from their account when they are signed in. */
export function useCheckoutForm() {
  const { user } = useAuth();
  const [values, setValues] = useState({
    email: '',
    shipping: emptyAddress(),
    billing: emptyAddress(),
    sameBilling: true,
    createAccount: false,
    note: '',
    noteOpen: false,
    payment: 'razorpay',
  });
  const [errors, setErrors] = useState({});
  const [noThanks, setNoThanks] = useLocalStorage('bk_no_reminders', false);

  const set = (key, value) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: '' } : e));
  };
  const setAddress = (which) => (key, value) => {
    setValues((v) => ({ ...v, [which]: { ...v[which], [key]: value } }));
    setErrors((e) => (e[`${which}.${key}`] ? { ...e, [`${which}.${key}`]: '' } : e));
  };

  useEffect(() => {
    if (!user) return undefined;
    let stale = false;
    setValues((v) => ({ ...v, email: v.email || user.email }));
    api
      .addresses()
      .then((saved) => {
        if (stale) return;
        setValues((v) => ({
          ...v,
          shipping: fillAddress(v.shipping, saved.shipping),
          billing: fillAddress(v.billing, saved.billing),
        }));
      })
      .catch(() => {}); // nothing saved, or the session ended: they can simply type it
    return () => {
      stale = true;
    };
  }, [user]);

  const check = () => ({
    ...(isEmail(values.email) ? {} : { email: 'Please enter a valid email address' }),
    ...checkAddress(values.shipping, 'shipping'),
    ...(values.sameBilling ? {} : checkAddress(values.billing, 'billing')),
  });

  return { user, values, set, setAddress, errors, setErrors, check, noThanks, setNoThanks };
}
