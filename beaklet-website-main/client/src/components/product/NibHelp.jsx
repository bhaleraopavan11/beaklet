import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { NIB_HELP } from '../../content/editions.js';
import { prefersReducedMotion } from '../../lib/format.js';

/**
 * "Not sure which nib to choose?" Opens a small panel; picking a writing style
 * selects the matching nib in the form above.
 */
export default function NibHelp({ nibs, open, onToggle, helped, onPick }) {
  const panel = useRef(null);
  const wasOpen = useRef(open);

  useEffect(() => {
    const opened = open && !wasOpen.current;
    wasOpen.current = open;
    if (!opened || !panel.current || prefersReducedMotion()) return undefined;
    const el = panel.current;
    gsap.fromTo(el, { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: 0.3 });
    return () => gsap.killTweensOf(el);
  }, [open]);

  const label = (code) => (nibs.find((n) => n.code === code) || {}).label || code;

  return (
    <>
      <p className="bkp-nib__help">
        {NIB_HELP.intro}{' '}
        <button type="button" className="bkp-nib__ask" aria-expanded={open ? 'true' : 'false'} aria-controls="bkp-nibhelp" onClick={onToggle}>
          {NIB_HELP.ask}
        </button>
      </p>
      <div className="bkp-nibhelp" id="bkp-nibhelp" hidden={!open} ref={panel}>
        <p className="bkp-nibhelp__q">{NIB_HELP.question}</p>
        <div className="bkp-nibhelp__opts">
          {NIB_HELP.options.map((o) => (
            <button type="button" key={o.nib} data-nib={o.nib} className={helped === o.nib ? 'on' : undefined} onClick={() => onPick(o.nib)}>
              <b>{o.title}</b><span>{o.text}</span>
            </button>
          ))}
        </div>
        <p className="bkp-nibhelp__a" hidden={!helped}>
          {helped ? `Set to ${label(helped)}. You can change it above at any time.` : ''}
        </p>
        <p className="bkp-nibhelp__more">Still unsure? <Link to="/contact/">Write to us</Link> and tell us how you write.</p>
      </div>
    </>
  );
}
