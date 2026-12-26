import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import BackLink from '../components/layout/BackLink.jsx';
import GiftBoxRow from '../components/giftbox/GiftBoxRow.jsx';
import { GIFT_BOX_DESC, GIFT_BOX_IMAGE, GIFT_BOX_INTRO } from '../content/giftbox.js';
import { useShop } from '../context/ShopContext.jsx';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { inr2 } from '../lib/format.js';
import { BOX_MAX, BOX_MIN, newBoxId } from '../lib/giftBox.js';
import '../styles/pages/giftbox.css';

const PER_PEN_MAX = 1; // one of each pen per box, as on the old site; raise it to allow doubles

const defaultNib = (pen) => (pen.nibs?.find((n) => n.code === 'EF') || pen.nibs?.[0])?.code || '';

/** "Build your gift box": choose pens and nibs, then add them to the cart as box items. */
export default function GiftBox() {
  useBodyClass('single-product');
  usePageTitle('Build Your Gift Box');
  const { pens, loading, loadError, loadProducts, addToCart } = useShop();
  // picks: { [slug]: { qty, nib } }; a pen with no entry is not chosen
  const [picks, setPicks] = useState({});
  const [note, setNote] = useState('');

  const chosen = useMemo(
    () => pens.filter((p) => (picks[p.slug]?.qty || 0) > 0).map((p) => ({ pen: p, ...picks[p.slug] })),
    [pens, picks]
  );
  const count = chosen.reduce((n, c) => n + c.qty, 0);
  // display only; the server prices the order again from the catalogue
  const totalPaise = chosen.reduce((n, c) => n + c.pen.pricePaise * c.qty, 0);

  const ready = count >= BOX_MIN && count <= BOX_MAX;

  const setQty = (pen, qty) =>
    setPicks((p) => {
      const others = Object.entries(p).reduce((n, [slug, v]) => n + (slug === pen.slug ? 0 : v.qty || 0), 0);
      const capped = Math.max(0, Math.min(BOX_MAX - others, PER_PEN_MAX, qty)); // never more than the box holds
      return { ...p, [pen.slug]: { nib: p[pen.slug]?.nib || defaultNib(pen), qty: capped } };
    });
  const setNib = (pen, nib) => setPicks((p) => ({ ...p, [pen.slug]: { qty: p[pen.slug]?.qty || 0, nib } }));

  const onSubmit = (e) => {
    e.preventDefault();
    if (!ready) return;
    const boxId = newBoxId(); // keeps this box, and its note, apart from any other box in the cart
    chosen.forEach((c, i) => {
      // only the last add opens the cart drawer
      addToCart(
        // one note per box, so it goes with the first pen only
        { slug: c.pen.slug, nib: c.nib, quantity: c.qty, inGiftBox: true, boxId, giftNote: i === 0 ? note.trim() : '' },
        { silent: i < chosen.length - 1 }
      );
    });
    setPicks({});
    setNote('');
  };

  const totalText = inr2(totalPaise);
  const countText = count === 1 ? '1 item' : `${count} items`;

  return (
    <main className="bkgb">
      <BackLink to="/shop/" />
      <nav className="bkgb-crumb"><Link to="/">Home</Link> <span>/</span> <Link to="/shop/">Shop</Link> <span>/</span> Gift box</nav>
      <section className="bkgb-hero">
        <div className="bkgb-hero__art">
          <img src={GIFT_BOX_IMAGE} alt="The Beaklet gift box" fetchpriority="high" decoding="async" />
        </div>
        <div className="bkgb-hero__build">
          <h1 className="bkgb-title">Build your gift box</h1>
          <div className="woosb-wrap woosb-bundled">
            <div className="woosb-before-text woosb-text">{GIFT_BOX_INTRO}</div>
            <div className="woosb-products woosb-products-layout-list">
              {loading && <p className="bkgb-status" role="status">Loading pens…</p>}
              {loadError && (
                <p className="bkgb-loaderr" role="alert">
                  We could not load the pens. <button type="button" onClick={loadProducts}>Try again</button>
                </p>
              )}
              {pens.filter((p) => !p.comingSoon).map((pen) => (
                <GiftBoxRow
                  key={pen.slug}
                  pen={pen}
                  qty={picks[pen.slug]?.qty || 0}
                  nib={picks[pen.slug]?.nib || defaultNib(pen)}
                  onQty={(q) => setQty(pen, q)}
                  boxFull={count >= BOX_MAX}
                  max={PER_PEN_MAX}
                  onNib={(n) => setNib(pen, n)}
                />
              ))}
            </div>
            <div className="woosb-summary woosb-text" aria-live="polite">
              <span className="woosb-total">
                <span className="woosb-total-label">Bundle price:</span> <span className="woosb-total-value">{totalText}</span>
              </span>
            </div>
            {count < BOX_MIN && <div className="woosb-alert woosb-text">{GIFT_BOX_INTRO}</div>}
          </div>
          <form className="cart" onSubmit={onSubmit}>
            {count > 0 && (
              <p className="bkgb-note">
                <label htmlFor="bkgb-note">Gift note (optional)</label>
                <textarea id="bkgb-note" rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
              </p>
            )}
            <span className="bkgb-stickytotal"><span>{countText}</span><b>{totalText}</b></span>
            <button type="submit" className={`single_add_to_cart_button button alt${ready ? '' : ' woosb-disabled'}`} disabled={!ready}>
              Add to cart
            </button>
          </form>
        </div>
      </section>
      <section className="bkgb-desc">
        <h2>{GIFT_BOX_DESC.heading}</h2>
        <p>{GIFT_BOX_DESC.intro}</p>
        {GIFT_BOX_DESC.sections.map((s) => (
          <div key={s.title}>
            <h3>{s.title}</h3>
            {s.paragraphs.map((t) => <p key={t}>{t}</p>)}
          </div>
        ))}
      </section>
    </main>
  );
}
