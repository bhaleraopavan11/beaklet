import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../lib/format.js';

gsap.registerPlugin(ScrollTrigger);

/**
 * "Sketch-in" for shop card art: each picture is drawn in from the left, from grey to colour,
 * as it scrolls into view. Same as the old initSketchIn.
 */
export function useShopSketchIn(gridRef, deps = []) {
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.utils.toArray('.bks-card__art', grid).forEach((el, i) => {
        gsap.fromTo(
          el,
          { clipPath: 'polygon(0 0, 18% 0, 4% 100%, 0 100%)', filter: 'grayscale(.9) contrast(.85) sepia(.25)' },
          {
            clipPath: 'polygon(0 0, 118% 0, 104% 100%, 0 100%)',
            filter: 'grayscale(0) contrast(1) sepia(0)',
            duration: 1.1,
            ease: 'power2.out',
            delay: (i % 3) * 0.12,
            scrollTrigger: { trigger: el, start: 'top 88%' },
            onComplete: () => { el.style.clipPath = 'none'; },
          }
        );
      });
    }, grid);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
