import { useEffect } from 'react';
import { gsap } from 'gsap';
import { isTouch } from '../lib/format.js';

const ZOOM = 2.1;

/**
 * Hover-to-zoom on the product photo (the old bkInitProductZoom).
 * The first hover loads the large original, then magnifies around the pointer.
 * Not used on touch screens.
 *
 * @param {React.RefObject<HTMLElement>} stageRef  the .bkp-hero__stage box
 * @param {React.RefObject<HTMLImageElement>} imgRef  the main photo
 * @param {string} zoomSrc  full-size version of the photo being shown
 */
export function useZoom(stageRef, imgRef, zoomSrc) {
  useEffect(() => {
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!stage || !img || isTouch()) return undefined;

    let active = false;
    let zoomedFor = '';
    let disposed = false;
    const killers = [];

    const enter = () => {
      if (active) return;
      active = true;
      if (zoomSrc && zoomedFor !== zoomSrc) {
        // show a wait cursor until the original is in, then zoom; never magnify the small copy
        stage.classList.add('bkp-zoom-wait');
        const hi = new Image();
        const done = () => {
          if (disposed) return;
          if (hi.naturalWidth) img.src = zoomSrc;
          zoomedFor = zoomSrc;
          stage.classList.remove('bkp-zoom-wait');
          if (active) { active = false; enter(); }
        };
        hi.onload = done;
        hi.onerror = done;
        hi.src = zoomSrc;
        killers.push(() => { hi.onload = null; hi.onerror = null; });
        return;
      }
      stage.classList.add('bkp-zoomed');
      gsap.to(img, { scale: ZOOM, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
    };
    const leave = () => {
      active = false;
      stage.classList.remove('bkp-zoomed');
      gsap.to(img, { scale: 1, transformOrigin: '50% 50%', duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
    };
    const onMove = (e) => {
      if (!active) return;
      const r = stage.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 100;
      const y = ((e.clientY - r.top) / r.height) * 100;
      const clamp = (n) => Math.max(0, Math.min(100, n));
      gsap.set(img, { transformOrigin: `${clamp(x)}% ${clamp(y)}%` });
    };
    // the little zoom badge toggles zoom for trackpads
    const badge = stage.querySelector('.bkp-hero__zoom');
    const onBadge = (e) => { e.preventDefault(); if (active) leave(); else enter(); };

    stage.addEventListener('mouseenter', enter);
    stage.addEventListener('mouseleave', leave);
    stage.addEventListener('mousemove', onMove);
    if (badge) badge.addEventListener('click', onBadge);

    // warm the cache so the first hover is instant
    const warm = setTimeout(() => { if (zoomSrc) new Image().src = zoomSrc; }, 1200);

    return () => {
      disposed = true;
      clearTimeout(warm);
      killers.forEach((k) => k());
      stage.removeEventListener('mouseenter', enter);
      stage.removeEventListener('mouseleave', leave);
      stage.removeEventListener('mousemove', onMove);
      if (badge) badge.removeEventListener('click', onBadge);
      stage.classList.remove('bkp-zoomed', 'bkp-zoom-wait');
      gsap.killTweensOf(img, 'scale,transformOrigin');
      if (active) gsap.set(img, { scale: 1, transformOrigin: '50% 50%' });
    };
  }, [stageRef, imgRef, zoomSrc]);
}
