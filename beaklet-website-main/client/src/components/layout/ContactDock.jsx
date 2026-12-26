import { useEffect, useRef, useState } from 'react';

/** Phone number and email, glued to the right edge of the screen. On phones it rests as a slim grip. */
export default function ContactDock() {
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => !root.current?.contains(e.target) && setOpen(false);
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  return (
    <div className={`bk-dock${open ? ' is-open' : ''}`} ref={root}>
      <a className="bk-dock__b" href="tel:+918652652512" aria-label="Call Beaklet on +91 86526 52512">
        <span>+91 86526 52512</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
      </a>
      <a className="bk-dock__b" href="mailto:official@beaklet.com" aria-label="Email Beaklet at official@beaklet.com">
        <span>official@beaklet.com</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></svg>
      </a>
      <button type="button" className="bk-dock__grip" aria-label="Show phone number and email" aria-expanded={open} onClick={() => setOpen((v) => !v)}><i /></button>
    </div>
  );
}
