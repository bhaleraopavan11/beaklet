import { useEffect } from 'react';

/**
 * The big background word (.bkp-echo) is as large as the stage allows, never cut off.
 * The stylesheet's size is the cap; long names (SANTORINI) shrink just enough to fit.
 *
 * @param {React.RefObject<HTMLElement>} echoRef
 * @param {React.RefObject<HTMLElement>} stageRef
 * @param {string} word  re-fit when the word changes
 */
export function usePdpEchoFit(echoRef, stageRef, word) {
  useEffect(() => {
    const e = echoRef.current;
    const st = stageRef.current;
    if (!e || !st) return undefined;
    let cancelled = false;

    const fit = () => {
      if (cancelled) return;
      e.style.removeProperty('font-size');
      const avail = st.clientWidth - 48; // 24px each side leaves room for the 1.06 intro scale
      for (let i = 0; i < 2 && e.offsetWidth > avail; i += 1) {
        e.style.setProperty('font-size', `${(parseFloat(getComputedStyle(e).fontSize) * avail) / e.offsetWidth}px`, 'important');
      }
    };
    fit();
    if (document.fonts) document.fonts.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', fit);
      e.style.removeProperty('font-size');
    };
  }, [echoRef, stageRef, word]);
}
