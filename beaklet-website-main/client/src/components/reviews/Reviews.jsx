import ReviewForm from './ReviewForm.jsx';
import { useReviews } from './useReviews.js';
import '../../styles/pages/reviews.css';

const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const Stars = ({ value, small }) => (
  <span className={`bkp-rev__stars${small ? ' bkp-rev__stars--s' : ''}`} style={{ '--r': value }} role="img" aria-label={`${value} out of 5`} />
);

/** "From fellow writers": the approved reviews and the form for a new one. */
export default function Reviews({ slug }) {
  const { items, count, average, send } = useReviews(slug);
  return (
    <section className="bkp-rev" id="reviews">
      <h2>From fellow writers</h2>
      {count > 0 && (
        <p className="bkp-rev__avg"><Stars value={average} /> {Number(average).toFixed(1)} from {count} review{count === 1 ? '' : 's'}</p>
      )}
      <div className="bkp-rev__list">
        {items.length === 0 && (
          <p className="bkp-rev__none">The first review is still unwritten. Tell us how your Beaklet is getting&nbsp;on.</p>
        )}
        {items.map((r, i) => (
          <article className="bkp-rev__item" key={`${r.createdAt}-${i}`}>
            <header>
              <strong>{r.name}</strong>
              <Stars value={r.rating} small />
              {r.verified && <em className="bkp-rev__verified">Verified buyer</em>}
              <time dateTime={r.createdAt}>{day(r.createdAt)}</time>
            </header>
            <p>{r.text}</p>
          </article>
        ))}
      </div>
      <ReviewForm onSend={send} />
    </section>
  );
}
