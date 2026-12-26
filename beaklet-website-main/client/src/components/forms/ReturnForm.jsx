import { useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import { useFormSubmit, honeypotStyle } from './useFormSubmit.js';
import '../../styles/pages/forms.css';

const PRODUCTS = [
  'The Hornbill', 'Mumbai Kaali Peeli', 'Kyoto', 'Miami', 'Athens', 'Marrakech',
  'Cartagena', 'Gift box', 'Ink Cartridge Set',
];
const REASONS = ['Arrived damaged', 'Incorrect item', 'Product fault', 'Change-of-mind enquiry', 'Something else'];

const EMPTY = { name: '', email: '', orderNumber: '', product: PRODUCTS[0], reason: REASONS[0], details: '', website: '' };

// Same limits as the server, so a large photo is refused before it is uploaded.
const MAX_PHOTOS = 4;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function photoProblem(files) {
  if (files.length > MAX_PHOTOS) return `Please choose at most ${MAX_PHOTOS} photos.`;
  if (files.some((f) => !TYPES.includes(f.type))) return 'Photos must be JPG, PNG or WebP.';
  if (files.some((f) => f.size > MAX_BYTES)) return 'Each photo must be 5 MB or smaller.';
  return '';
}

/** The return request form on the Refund & Returns page (was Contact Form 7). */
export default function ReturnForm() {
  const [values, setValues] = useState(EMPTY);
  const form = useFormSubmit(api.sendMessage, 'Thank you. We have your request and will write back soon.');
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const err = (key) =>
    form.fields[key] ? (
      <span className="wpcf7-not-valid-tip" role="alert">{form.fields[key]}</span>
    ) : null;

  const [photos, setPhotos] = useState([]);
  const fileInput = useRef(null);
  const photoError = photoProblem(photos) || form.fields.photos;

  function onSubmit(e) {
    e.preventDefault();
    if (photoProblem(photos)) {
      fileInput.current.focus();
      return;
    }
    // multipart, because of the photos
    const body = new FormData();
    const fields = {
      kind: 'return',
      name: values.name,
      email: values.email,
      phone: '',
      orderNumber: values.orderNumber,
      product: values.product,
      reason: values.reason,
      message: values.details,
      website: values.website,
    };
    Object.entries(fields).forEach(([key, value]) => body.append(key, value));
    photos.forEach((file) => body.append('photos', file));
    form.submit(
      body,
      () => {
        setValues(EMPTY);
        setPhotos([]);
        fileInput.current.value = '';
      },
      e.currentTarget
    );
  }

  return (
    <form className={`wpcf7-form bk-returnform ${form.status === 'error' ? 'invalid' : ''}`} aria-label="Return request form" onSubmit={onSubmit} noValidate>
      <div className="bkc-row">
        <div className="bkc-field">
          <p>
            <label htmlFor="bkr-name">Your name</label>
            <span className="wpcf7-form-control-wrap">
              <input id="bkr-name" type="text" maxLength={400} aria-required="true" aria-invalid={Boolean(form.fields.name)} value={values.name} onChange={set('name')} autoComplete="name" />
              {err('name')}
            </span>
          </p>
        </div>
        <div className="bkc-field">
          <p>
            <label htmlFor="bkr-email">Email used for the order</label>
            <span className="wpcf7-form-control-wrap">
              <input id="bkr-email" type="email" maxLength={400} aria-required="true" aria-invalid={Boolean(form.fields.email)} value={values.email} onChange={set('email')} autoComplete="email" />
              {err('email')}
            </span>
          </p>
        </div>
      </div>
      <div className="bkc-row">
        <div className="bkc-field">
          <p>
            <label htmlFor="bkr-order">Order number</label>
            <span className="wpcf7-form-control-wrap">
              <input id="bkr-order" type="text" maxLength={400} aria-required="true" aria-invalid={Boolean(form.fields.orderNumber)} value={values.orderNumber} onChange={set('orderNumber')} />
              {err('orderNumber')}
            </span>
          </p>
        </div>
        <div className="bkc-field">
          <p>
            <label htmlFor="bkr-product">Product</label>
            <span className="wpcf7-form-control-wrap">
              <select id="bkr-product" aria-required="true" value={values.product} onChange={set('product')}>
                {PRODUCTS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </span>
          </p>
        </div>
      </div>
      <div className="bkc-field">
        <p>
          <label htmlFor="bkr-reason">Reason for request</label>
          <span className="wpcf7-form-control-wrap">
            <select id="bkr-reason" aria-required="true" value={values.reason} onChange={set('reason')}>
              {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </span>
        </p>
      </div>
      <div className="bkc-field">
        <p>
          <label htmlFor="bkr-details">Details</label>
          <span className="wpcf7-form-control-wrap">
            <textarea id="bkr-details" cols={40} rows={4} maxLength={2000} aria-required="true" aria-invalid={Boolean(form.fields.message)} value={values.details} onChange={set('details')} />
            {err('message')}
          </span>
        </p>
      </div>
      <div className="bkc-field">
        <p>
          <label htmlFor="bkr-photos">Photos, if relevant</label>
          <span className="wpcf7-form-control-wrap">
            <input
              id="bkr-photos"
              type="file"
              ref={fileInput}
              accept={TYPES.join(',')}
              multiple
              aria-invalid={Boolean(photoError)}
              onChange={(e) => setPhotos([...e.target.files])}
            />
            {photoError && <span className="wpcf7-not-valid-tip" role="alert">{photoError}</span>}
          </span>
        </p>
      </div>
      <div style={honeypotStyle} aria-hidden="true">
        <label htmlFor="bkr-website">Website</label>
        <input id="bkr-website" type="text" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} />
      </div>
      <p className="bkc-sendrow">
        <button className="bkc-submit" type="submit" disabled={form.sending}>
          {form.sending ? 'Sending…' : 'Send return request'}
        </button>
      </p>
      {form.message && (
        <div className="wpcf7-response-output" role="status" aria-live="polite">{form.message}</div>
      )}
    </form>
  );
}
