import { useShopPens } from '../hooks/useShopPens.js';
import LoadFailed from '../components/checkout/LoadFailed.jsx';
import BackLink from '../components/layout/BackLink.jsx';
import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { useShop } from '../context/ShopContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useReveals } from '../hooks/useReveals.js';
import { useShopQuickAdd } from '../hooks/useShopQuickAdd.js';
import { WISHLIST, savedLine } from '../content/shop.js';
import { inr, prefersReducedMotion } from '../lib/format.js';
import { HeartIcon } from '../components/shop/CardButtons.jsx';

/** One saved pen. Removing fades it out first, like the old page. */
function WishItem({ pen, cartLabel, onCart, onRemove }) {
  const el = useRef(null);
  const tween = useRef(null);

  useEffect(() => () => { if (tween.current) tween.current.kill(); }, []);

  const remove = () => {
    if (tween.current) return;
    if (!el.current || prefersReducedMotion()) {
      onRemove(pen.slug);
      return;
    }
    tween.current = gsap.to(el.current, { autoAlpha: 0, scale: 0.92, duration: 0.3, onComplete: () => onRemove(pen.slug) });
  };

  return (
    <article className="bkwl-item" data-slug={pen.slug} ref={el}>
      <Link className="bkwl-item__art" to={`/product/${pen.slug}/`} style={{ backgroundImage: `url('${pen.images.cover}')` }} data-ink={pen.ink} aria-label={pen.name}>
        <img src={pen.images.main} alt="" loading="lazy" />
      </Link>
      <div className="bkwl-item__meta">
        <Link to={`/product/${pen.slug}/`} data-ink={pen.ink}>{pen.name}</Link>
        <span>{inr(pen.pricePaise)}</span>
      </div>
      <div className="bkwl-item__row">
        <button className="bkwl-item__cart" type="button" onClick={() => onCart(pen)}>{cartLabel}</button>
        <button className="bkwl-item__rm" type="button" onClick={remove}>Remove</button>
      </div>
    </article>
  );
}

export default function Wishlist() {
  usePageTitle('Wishlist');
  const { loading, loadError, wishlist, toggleWish } = useShop();
  const pens = useShopPens();
  const { quickAdd, labelFor } = useShopQuickAdd();
  const root = useRef(null);
  useReveals(root, [pens.length]);

  // Saved pens that still exist in the catalogue, newest first.
  const newestFirst = useMemo(() => wishlist.map((s) => pens.find((p) => p.slug === s)).filter(Boolean), [wishlist, pens]);
  // The grid reads oldest first, like the old page.
  const items = useMemo(() => newestFirst.slice().reverse(), [newestFirst]);

  // Postcards of the saved pens, newest in front; topped up with the launch three so the fan is never bare.
  const fan = useMemo(() => {
    const picks = newestFirst.slice(0, 3).map((p) => p.slug);
    WISHLIST.fanFill.forEach((s) => {
      if (picks.length < 3 && !picks.includes(s)) picks.push(s);
    });
    return picks.map((s) => pens.find((p) => p.slug === s) || null);
  }, [newestFirst, pens]);

  const ready = !loading && pens.length > 0;

  return (
    <main className="bkc" style={{ '--bk-page-ink': '#2C45C4' }} ref={root}>
      <BackLink />
      <div className="bks bks--wl">
        <div className="bkwl-hero">
          <div className="bkwl-hero__in">
            <div className="bkwl-hero__txt">
              <p className="bkwl-hero__eyebrow">{WISHLIST.eyebrow}</p>
              <h1>{WISHLIST.title}</h1>
              <p className="bkwl-hero__count" id="bk-wishcount-line">{ready ? savedLine(items.length) : ''}</p>
            </div>
            <div className="bkwl-hero__fan" id="bk-wishfan" aria-hidden="true">
              {ready && fan.map((p, i) =>
                p ? <span key={p.slug} className={'bkwl-pc bkwl-pc--' + ['c', 'l', 'r'][i]} style={{ backgroundImage: `url('${p.images.cover}')` }} /> : null
              )}
            </div>
          </div>
        </div>
        <div id="bk-wishlist">
          {loadError && !pens.length && <LoadFailed />}
          {ready && !items.length && (
            <div className="bkwl-empty">
              <HeartIcon />
              <p>{WISHLIST.emptyText}</p>
              <Link className="bkc-btn" to="/shop/">{WISHLIST.emptyButton}</Link>
            </div>
          )}
          {ready && items.length > 0 && (
            <div className="bkwl-grid">
              {items.map((pen) => (
                <WishItem key={pen.slug} pen={pen} cartLabel={labelFor(pen.slug)} onCart={quickAdd} onRemove={toggleWish} />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
