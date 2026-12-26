import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { useShop } from '../../context/ShopContext.jsx';
import { prefersReducedMotion } from '../../lib/format.js';

/** Small confirmation that pops up from the bottom ("Added to cart"). One at a time. */
export default function Toast() {
  const { toast, hideToast, productBySlug, openCart } = useShop();
  const el = useRef(null);

  useEffect(() => {
    if (!toast || !el.current) return undefined;
    const node = el.current;
    const animate = !prefersReducedMotion();
    const hasActions = toast.kind === 'cart';
    if (animate) {
      const check = node.querySelector('.bk-toast__check path');
      const len = check.getTotalLength();
      gsap.set(check, { strokeDasharray: len, strokeDashoffset: len });
      gsap
        .timeline()
        .fromTo(node, { y: 26, autoAlpha: 0, scale: 0.96 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.45, ease: 'back.out(1.6)' })
        .fromTo(node.querySelector('.bk-toast__blot'), { scale: 0 }, { scale: 1, duration: 0.5, ease: 'power2.out' }, '-=0.3')
        .to(check, { strokeDashoffset: 0, duration: 0.4, ease: 'power2.out' }, '-=0.25');
    } else {
      node.style.opacity = 1;
    }
    const timer = setTimeout(() => {
      if (animate) gsap.to(node, { y: 16, autoAlpha: 0, duration: 0.4, onComplete: hideToast });
      else hideToast();
    }, hasActions ? 5200 : 2600);
    return () => {
      clearTimeout(timer);
      gsap.killTweensOf(node);
    };
  }, [toast, hideToast]);

  if (!toast) return null;
  const product = toast.slug ? productBySlug(toast.slug) : null;

  return (
    <div
      key={toast.id}
      ref={el}
      className={`bk-toast bk-toast--${toast.kind || 'plain'}`}
      style={{ '--bk-toast-ink': product ? product.ink : '#2C45C4' }}
      role="status"
    >
      <span className="bk-toast__blot" aria-hidden="true" />
      <svg className="bk-toast__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 12.5l5 5L19.5 7" /></svg>
      <div className="bk-toast__txt">
        <strong>{toast.title}</strong>
        {product && <span>{product.name}</span>}
      </div>
      {toast.kind === 'cart' && (
        <div className="bk-toast__acts">
          <button type="button" onClick={() => { hideToast(); openCart(); }}>View cart</button>
          <Link to="/checkout/" onClick={hideToast}>Checkout</Link>
        </div>
      )}
    </div>
  );
}
