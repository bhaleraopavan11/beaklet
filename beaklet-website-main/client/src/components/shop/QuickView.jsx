import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { useShop } from '../../context/ShopContext.jsx';
import { useBodyClass } from '../../hooks/useBodyClass.js';
import { useDialog } from '../../hooks/useDialog.js';
import { useShopScrollTrap } from '../../hooks/useShopScrollTrap.js';
import { inr, prefersReducedMotion } from '../../lib/format.js';

/**
 * Quick view: a small window over the shop with the pen, its price and a nib choice.
 * "Add to cart" adds it and opens the cart drawer.
 */
export default function QuickView({ pen, onClose }) {
  const { addToCart } = useShop();
  const nibs = pen.nibs && pen.nibs.length ? pen.nibs : [{ code: 'EF', label: 'Extra fine' }, { code: 'F', label: 'Fine' }];
  const [nib, setNib] = useState(nibs[0].code);
  const [adding, setAdding] = useState(false);
  const root = useRef(null);
  const panel = useRef(null);
  const leaving = useRef(null);

  useBodyClass('bkqv-open');
  useShopScrollTrap(root, '.bkqv__panel');

  // Fade out first (unless the visitor prefers less motion), then tell the page to remove us.
  const close = useCallback(() => {
    if (leaving.current) return;
    if (!root.current || prefersReducedMotion()) {
      onClose();
      return;
    }
    leaving.current = gsap.to(root.current, { autoAlpha: 0, duration: 0.25, onComplete: onClose });
  }, [onClose]);

  useDialog(panel, true, close, '[role="radio"]');

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(root.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 });
      gsap.fromTo(panel.current, { y: 30, scale: 0.96 }, { y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.4)' });
    }, root);
    return () => ctx.revert();
  }, []);

  useEffect(() => () => { if (leaving.current) leaving.current.kill(); }, []);

  const add = () => {
    setAdding(true);
    addToCart({ slug: pen.slug, nib, quantity: 1 });
    onClose();
  };

  return createPortal(
    <div className="bkqv" ref={root} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="bkqv__panel" ref={panel} role="dialog" aria-modal="true" aria-label={pen.name}>
        <button className="bkqv__close" aria-label="Close" onClick={close}>&times;</button>
        <div className="bkqv__art" style={{ backgroundImage: `url('${pen.images.cover}')` }}>
          <img src={pen.images.main} alt="" />
        </div>
        <div className="bkqv__body">
          <h3>{pen.name}</h3>
          <p className="bkqv__sub">{pen.tagline}</p>
          <p className="bkqv__price">{inr(pen.pricePaise)}</p>
          <p className="bkqv__label" id="bkqv-nib">Choose your nib</p>
          <div className="bkqv__nibs" role="radiogroup" aria-labelledby="bkqv-nib">
            {nibs.map((n) => (
              <button
                type="button"
                role="radio"
                aria-checked={nib === n.code ? 'true' : 'false'}
                className={nib === n.code ? 'on' : undefined}
                data-nib={n.code}
                key={n.code}
                onClick={() => setNib(n.code)}
              >
                {n.label}
              </button>
            ))}
          </div>
          <div className="bkqv__acts">
            <button className="bkqv__atc" type="button" disabled={adding} onClick={add}>
              {adding ? 'Adding\u2026' : 'Add to cart'}
            </button>
            <Link className="bkqv__full" to={`/product/${pen.slug}/`} data-ink={pen.ink} onClick={onClose}>
              Full details &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
