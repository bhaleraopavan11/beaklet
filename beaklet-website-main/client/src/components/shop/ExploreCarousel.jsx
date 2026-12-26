import { useShopPens } from '../../hooks/useShopPens.js';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useCarousel } from '../../hooks/useCarousel.js';
import { inr } from '../../lib/format.js';
import CardButtons from './CardButtons.jsx';

/** Dark text on pale inks, white on deep ones, so the label on the colour bar stays readable. */
export function readableOn(hex) {
  const n = Number.parseInt(String(hex).replace('#', ''), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? '#17181c' : '#fff';
}

// The home page words two things its own way: a category line on every card, and "Meet Santorini".
const barLabel = (p, onHome) => (onHome && p.key === 'santorini' ? `Meet ${p.city}` : `Explore ${p.city}`);

/**
 * Sideways-scrolling row of pen cards ("Which one caught your eye?").
 * Used on the home page and under each product.
 *
 * @param {string}  [excludeSlug]  leave one pen out (the one being viewed)
 * @param {boolean} [onHome]       use the home page's wording
 */
export default function ExploreCarousel({ excludeSlug, onHome = false }) {
  const pens = useShopPens();
  const wrap = useRef(null);
  const list = pens.filter((p) => p.slug !== excludeSlug);
  useCarousel(wrap, [list.length]);

  return (
    <>
      {/* the big portrait cards are the home page's; under a product they are the smaller wide ones */}
      <div className={`bkx${onHome ? ' bkx--pens' : ''}`} ref={wrap}>
        <button className="bkx-arrow bkx-arrow--prev" aria-label="Previous">&larr;</button>
        <div className="bkx-track">
          {list.map((p) => (
            <Link className="bks-card bkx-card" to={`/product/${p.slug}/`} key={p.slug} data-ink={p.ink} draggable={false}>
              <span
                className="bks-card__art"
                style={{ backgroundImage: `url('${p.images.cover}')`, backgroundPosition: p.key === 'hornbill' ? 'left center' : undefined }}
              >
                <img className="bks-card__pen" src={p.images.main} alt="" loading="lazy" decoding="async" draggable={false} />
                <CardButtons pen={p} />
              </span>
              <span className="bks-card__meta">
                {onHome && <span className="bks-card__cat">Writing instrument</span>}
                <strong>{p.city}</strong>
                <span>{inr(p.pricePaise).replace('₹', '')}</span>
              </span>
              <span className="bks-card__bar" style={{ background: p.ink, color: readableOn(p.ink) }}>{barLabel(p, onHome)}</span>
            </Link>
          ))}
        </div>
        <button className="bkx-arrow bkx-arrow--next" aria-label="Next">&rarr;</button>
      </div>
      <div className="bkx-progress"><span /></div>
    </>
  );
}
