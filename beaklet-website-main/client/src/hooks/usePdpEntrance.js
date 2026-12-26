import { useEffect, useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { inr, isTouch, prefersReducedMotion } from '../lib/format.js';

gsap.registerPlugin(ScrollTrigger);

/**
 * The product page's entrance and scroll motion (the old initPdpEntrance):
 * title letters rise, price counts up, the photo is drawn in through a circle,
 * the buy column fades in, plus the parallax and underline-draw on scroll.
 *
 * The title letters (.bkp-c) and underline SVGs are rendered by the page itself,
 * so this hook only animates what is already there.
 *
 * @param {React.RefObject<HTMLElement>} rootRef  the <main class="bkp">
 * @param {React.RefObject<HTMLElement>} priceRef  the .bkp-price element
 * @param {number} pricePaise
 */
export function usePdpEntrance(rootRef, priceRef, pricePaise) {
  // The price element is left empty by React and filled here, so the count-up can
  // rewrite it without fighting React over the text node.
  useLayoutEffect(() => {
    if (priceRef.current) priceRef.current.textContent = inr(pricePaise);
  }, [priceRef, pricePaise]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return undefined;
    const priceEl = priceRef.current;
    const touch = isTouch();

    const ctx = gsap.context(() => {
      const counter = { v: 0 };
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo('.bkp-eyebrow', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5 })
        .fromTo('.bkp-c', { yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 0.65, stagger: 0.022, ease: 'back.out(1.6)' }, '-=0.2')
        .fromTo('.bkp-sub', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6 }, '-=0.4');
      if (priceEl) {
        // price count-up (₹0 to the real price)
        tl.to(counter, {
          v: pricePaise,
          duration: 0.9,
          ease: 'power2.out',
          onUpdate: () => { priceEl.textContent = inr(counter.v); },
        }, '-=0.3');
      }
      tl.fromTo('.bkp-echo', { autoAlpha: 0, scale: 1.06 }, { autoAlpha: 1, scale: 1, duration: 1.1 }, '-=0.9');
      tl.fromTo('#bkp-main-img', { clipPath: 'circle(0% at 50% 60%)' }, { clipPath: 'circle(75% at 50% 50%)', duration: 1.1, ease: 'power2.inOut' }, '-=0.9');

      // buy column reveals on its own quick timeline, never waiting for the gallery
      gsap.set('.bkp-cart, .bkp-acc, .bkp-buynow', { autoAlpha: 0, y: 18 });
      gsap.to('.bkp-cart, .bkp-acc, .bkp-buynow', { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out', delay: 0.7 });

      // barely-there breathing: presence, not advertising motion
      gsap.to('#bkp-main-img', { scale: 1.008, duration: 4.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 4 });

      // echo type drifts slower than the pen (depth), desktop only
      if (!touch) {
        gsap.to('.bkp-echo', {
          yPercent: 26,
          ease: 'none',
          scrollTrigger: { trigger: '.bkp-hero', start: 'top top', end: 'bottom top', scrub: 0.7 },
        });
      }

      // hotspot dots idle bob
      gsap.utils.toArray('.bk-spot').forEach((s, i) => {
        gsap.to(s, { y: -5, duration: 1.8 + i * 0.3, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.4 });
      });

      // specs rows write in one line at a time on scroll
      gsap.utils.toArray('.bkp-specs tr').forEach((row, i) => {
        gsap.fromTo(row, { autoAlpha: 0, x: -14 }, {
          autoAlpha: 1, x: 0, duration: 0.5, delay: i * 0.06, ease: 'power2.out',
          scrollTrigger: { trigger: row, start: 'top 92%' },
        });
      });

      // culture sketch gentle parallax
      const map = root.querySelector('.bk-map img');
      if (map) {
        gsap.fromTo(map, { yPercent: -4 }, {
          yPercent: 4,
          ease: 'none',
          scrollTrigger: { trigger: '.bk-map', start: 'top bottom', end: 'bottom top', scrub: 0.8 },
        });
      }

      // heading ink underline draw
      gsap.utils.toArray('.bkp-craft__h .bk-underline path, .bkp-culture__h .bk-underline path').forEach((path) => {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          duration: 0.9,
          ease: 'power2.out',
          scrollTrigger: { trigger: path.closest('h2'), start: 'top 82%' },
        });
      });
    }, root);

    return () => {
      ctx.revert();
      if (priceEl) priceEl.textContent = inr(pricePaise); // the count-up may have been cut short
    };
  }, [rootRef, priceRef, pricePaise]);
}
