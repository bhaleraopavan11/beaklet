import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useShop } from '../../context/ShopContext.jsx';
import { prefersReducedMotion } from '../../lib/format.js';
import { useCardTools } from './CardTools.jsx';

/** The small heart icon the old site used everywhere (drawn by the stylesheet). */
export const HeartIcon = () => <i className="bk-ico bk-ico--heart" aria-hidden="true" />;

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const CompareIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7h11M4 7l3-3M4 7l3 3" />
    <path d="M20 17H9M20 17l-3-3M20 17l-3 3" />
  </svg>
);

/** Heart, "Quick view" and "Compare" on top of a pen card's picture (shop grid and carousels). */
export default function CardButtons({ pen }) {
  const { hasWish, toggleWish } = useShop();
  const { openQuickView, toggleCompare, isComparing } = useCardTools();
  const heart = useRef(null);
  const saved = hasWish(pen.slug);

  // Stop the little pop animation if the card goes away while it plays.
  useEffect(() => {
    const el = heart.current;
    return () => {
      if (el) gsap.killTweensOf(el);
    };
  }, []);

  // The buttons sit inside the card's link: they must not follow it.
  const own = (fn) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  const onHeart = own(() => {
    const added = toggleWish(pen.slug);
    if (added && heart.current && !prefersReducedMotion()) {
      gsap.fromTo(heart.current, { scale: 1.5 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.2, 0.5)' });
    }
  });

  return (
    <>
      <button ref={heart} className={`bk-wish${saved ? ' on' : ''}`} type="button" aria-label="Save for later" onClick={onHeart}>
        <HeartIcon />
      </button>
      <span className="bk-cardacts">
        <button className="bk-cardact bk-qv" type="button" title="Quick view" onClick={own(() => openQuickView(pen.slug))}>
          <EyeIcon />
          <em>Quick view</em>
        </button>
        <button className={`bk-cardact bk-cmp${isComparing(pen.slug) ? ' on' : ''}`} type="button" title="Compare" onClick={own(() => toggleCompare(pen.slug))}>
          <CompareIcon />
          <em>Compare</em>
        </button>
      </span>
    </>
  );
}
