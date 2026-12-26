import { useEffect, useRef, useState } from 'react';
import { useShop } from '../../context/ShopContext.jsx';

/** The share icon and its small menu: copy link, WhatsApp, email, and the phone's own share sheet. */
export default function ShareButton({ slug }) {
  const { showToast } = useShop();
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const pop = useRef(null);
  const url = () => window.location.href.split('?')[0].split('#')[0];
  const title = () => document.title;

  useEffect(() => {
    if (!open) return undefined;
    const first = pop.current && pop.current.querySelector('[role="menuitem"]');
    if (first) first.focus();
    const outside = (e) => {
      if (pop.current && !pop.current.contains(e.target) && btn.current && !btn.current.contains(e.target)) setOpen(false);
    };
    const esc = (e) => {
      if (e.key === 'Escape') { setOpen(false); if (btn.current) btn.current.focus(); }
    };
    // wait a tick so the click that opened the menu does not close it again
    const t = setTimeout(() => {
      document.addEventListener('click', outside);
      document.addEventListener('keydown', esc);
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const copy = () => {
    const u = url();
    const ok = () => { showToast('Link copied', { slug, kind: 'plain' }); setOpen(false); };
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = u;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) { /* nothing more to try */ }
      ta.remove();
      ok();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(u).then(ok, fallback);
    else fallback();
  };
  const more = () => {
    setOpen(false);
    navigator.share({ title: title(), url: url() }).catch(() => {});
  };

  return (
    <>
      <button
        className="bkp-share"
        type="button"
        aria-label="Share this Beaklet"
        aria-haspopup="true"
        aria-expanded={open ? 'true' : 'false'}
        ref={btn}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="18" cy="5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="19" r="2.6" />
          <path d="m8.3 10.8 7.4-4.3M8.3 13.2l7.4 4.3" />
        </svg>
      </button>
      {open && (
        <div className="bk-sharepop" role="menu" ref={pop}>
          <button type="button" role="menuitem" onClick={copy}>Copy link</button>
          <a role="menuitem" href={`https://wa.me/?text=${encodeURIComponent(`${title()} ${url()}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>WhatsApp</a>
          <a role="menuitem" href={`mailto:?subject=${encodeURIComponent(title())}&body=${encodeURIComponent(url())}`} onClick={() => setOpen(false)}>Email</a>
          {navigator.share && <button type="button" role="menuitem" onClick={more}>More options</button>}
        </div>
      )}
    </>
  );
}
