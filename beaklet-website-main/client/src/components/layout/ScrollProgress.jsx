import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/** Thin ink line at the top of the page that fills as you scroll. Also flags <body> once the page has scrolled. */
export default function ScrollProgress() {
  const bar = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      bar.current.style.setProperty('--p', `${(p * 100).toFixed(2)}%`);
      bar.current.style.setProperty('--s', p.toFixed(4));
      document.body.classList.toggle('bk-scrolled', window.scrollY > 70);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [pathname]);

  return <div className="bk-progress" ref={bar} style={{ color: '#2C45C4' }}><span className="bk-progress__nib" /></div>;
}
