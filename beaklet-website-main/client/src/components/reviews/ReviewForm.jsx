import { Fragment, useState } from 'react';

const EMPTY = { rating: 0, name: '', email: '', text: '', website: '' };

/** "Write a review": stars, name, email and the words. */
export default function ReviewForm({ onSend }) {
  const [form, setForm] = useState(EMPTY);
  const [state, setState] = useState({ status: 'idle', message: '' }); // idle | sending | done | error
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: 'sending', message: '' });
    try {
      await onSend({ ...form, rating: Number(form.rating) });
      setForm(EMPTY);
      setState({ status: 'done', message: 'Thank you. Your review will appear once we have read it.' });
    } catch (err) {
      setState({ status: 'error', message: Object.values(err.fields || {})[0] || err.message });
    }
  };

  return (
    <div className="bkp-rev__form">
      <h3>Write a review</h3>
      <form onSubmit={submit}>
        <div className="bkp-rev__stars-in" role="radiogroup" aria-label="Your rating">
          {[5, 4, 3, 2, 1].map((n) => (
            <Fragment key={n}>
              <input type="radio" id={`bk-r${n}`} name="rating" value={n} required checked={Number(form.rating) === n} onChange={set('rating')} />
              <label htmlFor={`bk-r${n}`} aria-label={`${n} stars`}>★</label>
            </Fragment>
          ))}
        </div>
        <div className="bkp-rev__row">
          <input type="text" name="name" placeholder="Your name" aria-label="Your name" required maxLength={60} value={form.name} onChange={set('name')} />
          <div>
            <input type="email" name="email" placeholder="Your email" aria-label="Your email" required value={form.email} onChange={set('email')} />
            <p className="bkp-rev__help">Your email won’t appear with your&nbsp;review.</p>
          </div>
        </div>
        <textarea name="text" rows="4" placeholder="How does it write?" aria-label="Your review" required maxLength={2000} value={form.text} onChange={set('text')} />
        {/* left empty by people; robots fill it in */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="bk-hp" value={form.website} onChange={set('website')} />
        <button type="submit" className="bkp-rev__submit" disabled={state.status === 'sending'}>Post review</button>
        {state.message && <p className={`bk-formnote bk-formnote--${state.status}`} role="status">{state.message}</p>}
      </form>
    </div>
  );
}
