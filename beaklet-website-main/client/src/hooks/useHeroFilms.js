import { useEffect, useRef, useState } from 'react';

/** True on screens 700px wide or narrower; follows the screen if it changes (rotating a phone). */
export function useHeroPhone() {
  const query = '(max-width: 700px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setPhone(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return phone;
}

/** True while the element is on screen AND the browser tab is showing. */
export function useHeroWatching(ref) {
  const [inView, setInView] = useState(true);
  const [tabShown, setTabShown] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver((entries) => setInView(entries[0].isIntersecting), { threshold: 0.05 });
    io.observe(el);
    const onVis = () => setTabShown(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ref]);
  return inView && tabShown;
}

/**
 * Plays only the active film and pauses the rest.
 * @param {React.MutableRefObject<HTMLVideoElement[]>} videos  one per scene
 * @param {number} cur       active scene
 * @param {boolean} unmuted  the visitor pressed the sound button
 * @param {boolean} watching hero on screen and tab visible
 * @param {unknown} reloadKey changes when the film files change (phone / desktop)
 */
export function useHeroPlayback(videos, cur, unmuted, watching, reloadKey) {
  const lastCur = useRef(cur);
  useEffect(() => {
    const switched = lastCur.current !== cur;
    lastCur.current = cur;
    videos.current.forEach((v, i) => {
      if (!v) return;
      v.muted = !unmuted;
      if (i === cur && watching) {
        // each visit replays the clip from its start
        if (switched && v.currentTime > 0.2) {
          try { v.currentTime = 0; } catch { /* not seekable yet */ }
        }
        const p = v.play();
        // a refused play (no gesture yet) simply leaves the poster showing
        if (p && p.catch) p.catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [videos, cur, unmuted, watching, reloadKey]);
}
