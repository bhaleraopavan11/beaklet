import { Link } from 'react-router-dom';
import { availOf, collOf } from '../../content/shop.js';
import { inr } from '../../lib/format.js';
import CardButtons from './CardButtons.jsx';

/**
 * One pen in the shop grid: picture, stamp, heart, quick view and compare buttons,
 * name and price, and the coloured "Add to cart" bar.
 *
 * @param {object}   pen          a pen from useShop().pens
 * @param {boolean}  hidden       filtered out (kept in the page, just not shown, like the old grid)
 * @param {string}   barLabel     text on the bar ("Add to cart" / "Adding…" / "Added")
 * @param {function} onQuickAdd   tap on the bar
 */
export default function ProductCard({ pen, hidden = false, barLabel: label = 'Add to cart', onQuickAdd, comingSoon = Boolean(pen.comingSoon) }) {
  // Buttons inside the card are inside its link: they must not follow it.
  const own = (fn) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  const barLabel = comingSoon ? 'Coming soon' : label === 'Add to cart' && pen.preOrder?.enabled ? 'Pre-order now' : label;
  const canQuickAdd = availOf(pen) === 'stock' && !comingSoon;

  return (
    <Link
      className="bks-card"
      to={`/product/${pen.slug}/`}
      data-ink={pen.ink}
      data-name={pen.city}
      data-avail={availOf(pen)}
      data-coll={collOf(pen)}
      data-slug={pen.slug}
      style={hidden ? { display: 'none' } : undefined}
    >
      <span className="bks-card__art" style={{ backgroundImage: `url('${pen.images.cover}')` }}>
        <img className="bks-card__pen" src={pen.images.main} alt="" fetchpriority="high" decoding="async" />
        <span className="bks-stamp" style={{ color: pen.ink }}>{pen.city}</span>
        <CardButtons pen={pen} />
      </span>
      <span className="bks-card__meta">
        <strong>{pen.city}</strong>
        <span>{inr(pen.pricePaise).replace('\u20B9', '')}</span>
      </span>
      {/* A real button so keyboard users can add too; like the heart above, own() stops the card's link. */}
      {canQuickAdd ? (
        <button
          className="bks-card__bar"
          style={{ background: pen.ink, border: 0, borderRadius: 0, width: '100%', cursor: 'pointer' }}
          onClick={own(() => onQuickAdd && onQuickAdd(pen))}
        >
          {barLabel}
        </button>
      ) : (
        <span className="bks-card__bar" style={{ background: pen.ink }}>{barLabel}</span>
      )}
    </Link>
  );
}
