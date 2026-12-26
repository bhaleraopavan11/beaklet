import { useEffect } from 'react';

/**
 * While an overlay is open the page behind must not scroll. Wheel and touch moves on the overlay
 * are stopped unless they land on the inner box that really can scroll (and even then they do not
 * hand the scroll on to the page). Same as the old bkTrapScroll.
 */
export function useShopScrollTrap(ref, innerSelector) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const block = (e) => {
      const box = innerSelector && e.target.closest ? e.target.closest(innerSelector) : null;
      if (!box || box.scrollHeight <= box.clientHeight) {
        e.preventDefault();
        return;
      }
      if (e.type === 'wheel') {
        const up = e.deltaY < 0;
        if ((up && box.scrollTop <= 0) || (!up && box.scrollTop + box.clientHeight >= box.scrollHeight - 1)) e.preventDefault();
      }
    };
    el.setAttribute('data-lenis-prevent', '');
    el.addEventListener('wheel', block, { passive: false });
    el.addEventListener('touchmove', block, { passive: false });
    return () => {
      el.removeEventListener('wheel', block);
      el.removeEventListener('touchmove', block);
    };
  }, [ref, innerSelector]);
}
