import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useFormSubmit, honeypotStyle } from './useFormSubmit.js';
import '../../styles/pages/forms.css';

const TOPICS = [
  'Choosing a Beaklet',
  'Order help',
  'Care or repair',
  'Gifting enquiry',
  'Press or collaboration',
  'Something else',
];

const EMPTY = { name: '', email: '', subject: TOPICS[0], orderNumber: '', message: '', website: '' };

/** The contact form (was Contact Form 7). Same classes as the old markup so the stylesheet applies. */
export default function ContactForm() {
  const [values, setValues] = useState(EMPTY);
  const form = useFormSubmit(api.sendMessage, 'Thank you. Your message is with us and we will write back soon.');
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const err = (key) =>
    form.fields[key] ? (
      <span className="wpcf7-not-valid-tip" role="alert">{form.fields[key]}</span>
    ) : null;

  function onSubmit(e) {
    e.preventDefault();
    form.submit(
      {
        kind: 'contact',
        name: values.name,
        email: values.email,
        phone: '',
        subject: values.subject,
        orderNumber: values.orderNumber,
        message: values.message,
        website: values.website,
      },
      () => setValues(EMPTY),
      e.currentTarget
    );
  }

  return (
    <form className={`wpcf7-form ${form.status === 'error' ? 'invalid' : ''}`} aria-label="Contact form" onSubmit={onSubmit} noValidate>
      <div className="bkc-row">
        <div className="bkc-field">
          <p>
            <label htmlFor="bkc-name">Your name</label>
            <span className="wpcf7-form-control-wrap">
              <input id="bkc-name" type="text" maxLength={400} aria-required="true" aria-invalid={Boolean(form.fields.name)} value={values.name} onChange={set('name')} autoComplete="name" />
              {err('name')}
            </span>
          </p>
        </div>
        <div className="bkc-field">
          <p>
            <label htmlFor="bkc-email">Your email</label>
            <span className="wpcf7-form-control-wrap">
              <input id="bkc-email" type="email" maxLength={400} aria-required="true" aria-invalid={Boolean(form.fields.email)} value={values.email} onChange={set('email')} autoComplete="email" />
              {err('email')}
            </span>
          </p>
        </div>
      </div>
      <div className="bkc-row">
        <div className="bkc-field">
          <p>
            <label htmlFor="bkc-topic">What can we help with?</label>
            <span className="wpcf7-form-control-wrap">
              <select id="bkc-topic" value={values.subject} onChange={set('subject')}>
                {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </span>
          </p>
        </div>
        <div className="bkc-field">
          <p>
            <label htmlFor="bkc-order">Order number, if you have one</label>
            <span className="wpcf7-form-control-wrap">
              <input id="bkc-order" type="text" maxLength={400} value={values.orderNumber} onChange={set('orderNumber')} />
              {err('orderNumber')}
            </span>
          </p>
        </div>
      </div>
      <div className="bkc-field">
        <p>
          <label htmlFor="bkc-message">Your message</label>
          <span className="wpcf7-form-control-wrap">
            <textarea id="bkc-message" cols={40} rows={4} maxLength={2000} aria-required="true" aria-invalid={Boolean(form.fields.message)} placeholder="Start wherever it’s easiest." value={values.message} onChange={set('message')} />
            {err('message')}
          </span>
        </p>
      </div>
      <div style={honeypotStyle} aria-hidden="true">
        <label htmlFor="bkc-website">Website</label>
        <input id="bkc-website" type="text" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} />
      </div>
      <p className="bkc-sendrow">
        <button className="bkc-submit" type="submit" disabled={form.sending}>
          {form.sending ? 'Sending…' : 'Send your message'}
        </button>
      </p>
      {form.message && (
        <div className="wpcf7-response-output" role="status" aria-live="polite">{form.message}</div>
      )}
    </form>
  );
}
