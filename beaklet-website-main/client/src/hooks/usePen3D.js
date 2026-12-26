import { useCallback, useEffect, useRef, useState } from 'react';
import { PEN_HOME, PEN_VIEWS } from '../content/home.js';

const MODEL = '/media/models/pen-v5-hornbill.glb';
const IDLE_MS = 7000; // after a tap on a part, drift back to the whole pen

/**
 * The 3D pen in "A few small things, working together".
 * It loads only when the pen is about to scroll into view. Tapping a part's label turns the
 * camera to that part; after a pause it goes back to the slowly turning whole pen.
 *
 * @param {React.RefObject<HTMLElement>} penRef  the ".bkh-spec2__pen" box (holds the flat picture)
 * @returns {{ active: number, focusPart: (i: number) => void }}
 */
export function usePen3D(penRef) {
  const [active, setActive] = useState(-1);
  const mvRef = useRef(null);
  const timers = useRef({ idle: null, spin: null });

  useEffect(() => {
    const pen = penRef.current;
    if (!pen) return undefined;
    const img = pen.querySelector('img');
    let cancelled = false;
    let mv = null;
    const t = timers.current;

    const boot = async () => {
      try { await import('@google/model-viewer'); } catch { return; } // flat picture stays
      if (cancelled) return;
      mv = document.createElement('model-viewer');
      mv.className = 'bkh-spec2__mv';
      mv.setAttribute('src', MODEL);
      mv.setAttribute('alt', 'Beaklet The Hornbill, a 3D model you can turn');
      mv.setAttribute('camera-controls', '');
      mv.setAttribute('disable-zoom', '');
      // the default closest distance would clamp every close-up in PEN_VIEWS
      mv.setAttribute('min-camera-orbit', 'auto auto 0.06m');
      mv.setAttribute('auto-rotate', '');
      mv.setAttribute('auto-rotate-delay', '0');
      mv.setAttribute('rotation-per-second', '10deg');
      mv.setAttribute('exposure', '1');
      mv.setAttribute('tone-mapping', 'neutral'); // colours match the client hex codes
      mv.setAttribute('shadow-intensity', '0.55');
      mv.setAttribute('interaction-prompt', 'none');
      mv.setAttribute('camera-orbit', PEN_HOME.orbit);
      if (img && img.src) mv.setAttribute('poster', img.src);
      // The flat picture goes away the moment the viewer is in the page.
      if (img) img.style.display = 'none';
      pen.classList.add('bkh-spec2__pen--3d');
      pen.insertBefore(mv, pen.firstChild);
      mvRef.current = mv;
    };

    const io = new IntersectionObserver((en) => {
      if (en[0].isIntersecting) { io.disconnect(); boot(); }
    }, { rootMargin: '400px' });
    io.observe(pen);

    return () => {
      cancelled = true;
      io.disconnect();
      clearTimeout(t.idle);
      clearTimeout(t.spin);
      if (mv) mv.remove();
      mvRef.current = null;
      pen.classList.remove('bkh-spec2__pen--3d');
      if (img) img.style.display = '';
      setActive(-1);
    };
  }, [penRef]);

  const focusPart = useCallback((i) => {
    const mv = mvRef.current;
    if (!mv) return;
    const t = timers.current;
    mv.removeAttribute('auto-rotate');
    mv.cameraTarget = PEN_VIEWS[i].target;
    // The angles are for the unturned pen: add however far the turntable has spun,
    // or the same part would be shown from a different side on every tap.
    const o = PEN_VIEWS[i].orbit.split(' ');
    mv.cameraOrbit = `${parseFloat(o[0]) + ((mv.turntableRotation || 0) * 180) / Math.PI}deg ${o[1]} ${o[2]}`;
    setActive(i);
    clearTimeout(t.idle);
    clearTimeout(t.spin);
    t.idle = setTimeout(() => {
      setActive(-1);
      mv.cameraTarget = PEN_HOME.target;
      mv.cameraOrbit = PEN_HOME.orbit;
      t.spin = setTimeout(() => mv.setAttribute('auto-rotate', ''), 1200);
    }, IDLE_MS);
  }, []);

  return { active, focusPart };
}
