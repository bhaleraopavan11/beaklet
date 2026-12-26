import { useEffect } from 'react';
import { gsap } from 'gsap';
import { prefersReducedMotion } from '../lib/format.js';

/**
 * Smooth open / close for every <details> inside `ref` (the old site's initAccordion).
 * The body is everything after <summary>; its height eases open and shut.
 * With reduced motion the browser's own instant toggle is left alone.
 *
 * One listener on the container handles every <details>, so nothing is rewired
 * when the contents change.
 *
 * @param {React.RefObject<HTMLElement>} ref  container holding the <details> elements
 * @param {unknown[]} deps  re-run when these change
 */
export function useAccordion(ref, deps = []) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const busy = new WeakSet();
    const touched = new Set();

    const bodiesOf = (d) => Array.from(d.children).filter((c) => c.tagName !== 'SUMMARY');
    const reset = (bodies) => {
      bodies.forEach((b) => gsap.set(b, { clearProps: 'height,opacity,overflow' }));
    };

    const onClick = (e) => {
      const sum = e.target.closest('summary');
      if (!sum || !root.contains(sum)) return;
      const d = sum.parentElement;
      if (!d || d.tagName !== 'DETAILS') return;
      if (prefersReducedMotion()) return; // native toggle
      e.preventDefault();
      if (busy.has(d)) return;
      busy.add(d);
      const bodies = bodiesOf(d);
      touched.add(bodies);
      gsap.set(bodies, { overflow: 'hidden' });
      if (d.open) {
        gsap.to(bodies, {
          height: 0,
          opacity: 0,
          duration: 0.32,
          ease: 'power2.inOut',
          onComplete: () => { d.open = false; reset(bodies); busy.delete(d); },
        });
      } else {
        d.open = true;
        gsap.fromTo(
          bodies,
          { height: 0, opacity: 0 },
          {
            height: 'auto',
            opacity: 1,
            duration: 0.42,
            ease: 'power2.out',
            onComplete: () => { reset(bodies); busy.delete(d); },
          }
        );
      }
    };

    root.addEventListener('click', onClick);
    return () => {
      root.removeEventListener('click', onClick);
      touched.forEach((bodies) => {
        gsap.killTweensOf(bodies);
        reset(bodies);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
