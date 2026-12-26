import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { isTouch, prefersReducedMotion } from '../../lib/format.js';

/** "Make this a gift": on a mouse, the box tilts to follow the cursor. */
export default function Gift() {
  const artRef = useRef(null);

  useEffect(() => {
    const art = artRef.current;
    const img = art && art.querySelector('img');
    if (!img || isTouch() || prefersReducedMotion()) return undefined;
    gsap.set(art, { perspective: 700 });
    const rx = gsap.quickTo(img, 'rotationX', { duration: 0.6, ease: 'power2.out' });
    const ry = gsap.quickTo(img, 'rotationY', { duration: 0.6, ease: 'power2.out' });
    const onMove = (e) => {
      const r = art.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 16);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 12);
      art.classList.add('bkh-gift__art--live');
    };
    const onLeave = () => { rx(0); ry(0); };
    art.addEventListener('mousemove', onMove);
    art.addEventListener('mouseleave', onLeave);
    return () => {
      art.removeEventListener('mousemove', onMove);
      art.removeEventListener('mouseleave', onLeave);
      art.classList.remove('bkh-gift__art--live');
      gsap.killTweensOf([art, img]);
      gsap.set(art, { clearProps: 'perspective' });
      gsap.set(img, { clearProps: 'transform' });
    };
  }, []);

  return (
    <section className="bkh-gift">
      <div className="bkh-gift__copy">
        <p className="bkh-eyebrow bkh-eyebrow--light">Gift box</p>
        <h2>Make this a <em>gift.</em></h2>
        <Link to="/product/gift-box/" className="bkh-gift__cta">Build your gift box <span>&rarr;</span></Link>
      </div>
      <div className="bkh-gift__art" ref={artRef}>
        <img decoding="async" src="/media/img/WhatsApp-Image-2026-12-01-at-11.11.43-1.png" alt="Beaklet gift box" />
        <p className="bkh-gift__hover">Move over the box. It moves with you.</p>
      </div>
    </section>
  );
}
