import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../lib/format.js';

gsap.registerPlugin(ScrollTrigger);

// Everything that fades up as it scrolls into view. Same list as the old site.
const SELECTOR = [
  '.bk-glass', '.bk-city-card', '.bk-ink', '.bk-map',
  '.bkp-card', '.bkp-city', '.bkp-craft__h', '.bkp-culture__h', '.bkp-explore h2', '.bkp-faq h2', '.bkp-specs', '.bkp-acc',
  '.bkh-cities__head', '.bkh-city-photo', '.bkh-special__diagram', '.bkh-city', '.bkh-quote blockquote',
  '.bkh-story__row', '.bkh-map', '.bkh-gift', '.bkh-final',
  '.bkc-hero__h', '.bkc-hero__sub', '.bkc-lead', '.bkc-big', '.bkc-split__l', '.bkc-split__r', '.bkc-values li',
  '.bkc-cat', '.bkc-faqlist details', '.bkc-legal__sec', '.bkc-contact__block', '.bkc-form', '.bkc-quote',
  '.bkc-clarity', '.bkc-final',
].join(', ');

/**
 * Fade sections up as they scroll into view.
 * @param {React.RefObject<HTMLElement>} scopeRef  only elements inside this node are animated
 * @param {unknown[]} deps  re-run when these change (for example after products load)
 */
export function useReveals(scopeRef, deps = []) {
  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.utils.toArray(SELECTOR, scope).forEach((el, i) => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 32 },
          { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', delay: (i % 3) * 0.06, scrollTrigger: { trigger: el, start: 'top 88%' } }
        );
      });
    }, scope);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
