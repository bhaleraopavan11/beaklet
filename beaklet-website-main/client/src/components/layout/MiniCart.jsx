import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import { MAX_QTY, useShop } from '../../context/ShopContext.jsx';
import CartNotice from '../checkout/CartNotice.jsx';
import { useDialog } from '../../hooks/useDialog.js';
import { inr, prefersReducedMotion } from '../../lib/format.js';

/** The cart drawer that slides in from the right. */
export default function MiniCart() {
  const { cartOpen, closeCart, cartLines, cartTotalPaise, setQuantity, removeItem } = useShop();
  const root = useRef(null);
  const drawer = useRef(null);
  const wasOpen = useRef(false);
  const { pathname } = useLocation();

  useEffect(() => closeCart(), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // The stylesheet shows the drawer while <body> has "bkmc-open"; GSAP handles the slide.
  useEffect(() => {
    const panel = root.current.querySelector('.bkmc__panel');
    const back = root.current.querySelector('.bkmc__back');
    const animate = !prefersReducedMotion();
    if (cartOpen) {
      document.body.classList.add('bkmc-open');
      if (animate) {
        gsap.fromTo(panel, { xPercent: 100 }, { xPercent: 0, duration: 0.5, ease: 'power3.out' });
        gsap.fromTo(back, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35 });
      }
    } else if (wasOpen.current) {
      if (animate) {
        gsap.to(panel, { xPercent: 100, duration: 0.4, ease: 'power3.in' });
        gsap.to(back, { autoAlpha: 0, duration: 0.3, onComplete: () => document.body.classList.remove('bkmc-open') });
      } else {
        document.body.classList.remove('bkmc-open');
      }
    }
    wasOpen.current = cartOpen;
  }, [cartOpen]);

  useDialog(drawer, cartOpen, closeCart); // after the effect above, which shows the drawer

  return (
    <div className="bkmc" ref={root}>
      <div className="bkmc__back" onClick={closeCart} />
      {/* inert (as a string, for React 18) keeps Tab out of the closed drawer */}
      <aside className="bkmc__panel" ref={drawer} role="dialog" aria-modal="true" aria-label="Cart" inert={cartOpen ? undefined : ''}>
        <header className="bkmc__head">
          <h3>Your Cart</h3>
          <button className="bkmc__close" aria-label="Close" onClick={closeCart}>&times;</button>
        </header>
        <div className="bkmc__items">
          <CartNotice />
          {cartLines.length === 0 ? (
            <div className="bkmc__empty">
              <p>Your cart is empty. Something might catch your eye.</p>
              <Link className="bkmc__shop" to="/shop/" onClick={closeCart}>Continue exploring</Link>
            </div>
          ) : (
            cartLines.map((line) => (
              <div className="bkmc__item" key={line.key}>
                <img src={line.product.images.pdp} alt="" />
                <div className="bkmc__meta">
                  <Link to={`/product/${line.slug}/`}>{line.product.name}</Link>
                  {line.nibLabel && <em>{line.nibLabel} nib</em>}
                  {line.giftWrap && <em>Gift wrapped</em>}
                  {line.inGiftBox && <em>In a gift box</em>}
                  <span>{inr(line.unitPaise)}</span>
                  <div className="bkmc__qty" role="group" aria-label="Quantity">
                    <button type="button" aria-label="One less" disabled={line.inGiftBox || line.quantity <= 1} onClick={() => setQuantity(line.key, line.quantity - 1)}>&minus;</button>
                    <output aria-live="polite">{line.quantity}</output>
                    <button type="button" aria-label="One more" disabled={line.inGiftBox || line.quantity >= MAX_QTY} onClick={() => setQuantity(line.key, line.quantity + 1)}>+</button>
                  </div>
                </div>
                <button className="bkmc__rm" type="button" aria-label={`Remove ${line.product.name}`} onClick={() => removeItem(line.key)}>Remove</button>
              </div>
            ))
          )}
        </div>
        {cartLines.length > 0 && (
          <footer className="bkmc__foot">
            <p className="bkmc__total">Subtotal <strong>{inr(cartTotalPaise)}</strong></p>
            <Link className="bkmc__checkout" to="/checkout/">Checkout</Link>
            <Link className="bkmc__viewcart" to="/cart/">View cart</Link>
          </footer>
        )}
      </aside>
    </div>
  );
}
