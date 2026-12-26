import { useEffect } from 'react';
import { prefersReducedMotion } from '../lib/format.js';

/**
 * Behaviour for a ".bkx" carousel: arrow buttons, the progress line under it,
 * and drag-to-scroll with a mouse (touch scrolls natively).
 *
 * Expected markup inside `wrapRef`:
 *   .bkx-arrow--prev, .bkx-track (holding .bkx-card items), .bkx-arrow--next
 * and, optionally, a ".bkx-progress > span" as the element right after the wrapper.
 */
export function useCarousel(wrapRef, deps = []) {
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const track = wrap.querySelector('.bkx-track');
    const prev = wrap.querySelector('.bkx-arrow--prev');
    const next = wrap.querySelector('.bkx-arrow--next');
    if (!track || !prev || !next) return undefined;
    const sibling = wrap.nextElementSibling;
    const progress = sibling && sibling.classList.contains('bkx-progress') ? sibling.querySelector('span') : null;
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';

    const step = () => {
      const card = track.querySelector('.bkx-card');
      return card ? card.getBoundingClientRect().width + 24 : 320;
    };
    const goNext = () => track.scrollBy({ left: step(), behavior });
    const goPrev = () => track.scrollBy({ left: -step(), behavior });

    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max - 2;
      if (progress && track.scrollWidth > 0) {
        const w = (track.clientWidth / track.scrollWidth) * 100;
        const travel = w > 0 ? ((100 - w) / w) * 100 : 0; // % of the bar's own width
        progress.style.width = `${w}%`;
        progress.style.transform = `translateX(${max > 0 ? (track.scrollLeft / max) * travel : 0}%)`;
      }
    };

    // Dragging only starts after real movement, otherwise plain clicks on cards would be swallowed.
    let down = false;
    let moved = false;
    let startX = 0;
    let startLeft = 0;
    const onDown = (e) => {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    };
    const onMove = (e) => {
      if (!down) return;
      if (!moved && Math.abs(e.clientX - startX) > 8) { moved = true; track.classList.add('dragging'); }
      if (moved) track.scrollLeft = startLeft - (e.clientX - startX);
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      track.classList.remove('dragging');
    };
    const onClickCapture = (e) => {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    };

    next.addEventListener('click', goNext);
    prev.addEventListener('click', goPrev);
    track.addEventListener('scroll', update, { passive: true });
    track.addEventListener('pointerdown', onDown);
    track.addEventListener('click', onClickCapture, true);
    window.addEventListener('resize', update);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    update();

    return () => {
      next.removeEventListener('click', goNext);
      prev.removeEventListener('click', goPrev);
      track.removeEventListener('scroll', update);
      track.removeEventListener('pointerdown', onDown);
      track.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('resize', update);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
