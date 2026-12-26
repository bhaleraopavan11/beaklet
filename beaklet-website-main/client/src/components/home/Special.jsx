import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { SPEC_LEFT, SPEC_RIGHT } from '../../content/home.js';
import { usePen3D } from '../../hooks/usePen3D.js';

/** "A few small things, working together": the pen with six labelled parts. */
export default function Special() {
  const penRef = useRef(null);
  const { active, focusPart } = usePen3D(penRef);

  const item = (it, i) => (
    <div
      className={`bkh-spec2__item${active === i ? ' on' : ''}`}
      key={it.h}
      onClick={() => focusPart(i)}
    >
      <strong>{it.h}</strong><span>{it.p}</span>
    </div>
  );

  return (
    <section className="bkh-special">
      <h2>A few small things, working together.</h2>
      <p className="bkh-special__sub">A beak-shaped clip. A nib waiting for a thought. Here’s how your Beaklet comes together.</p>
      <div className="bkh-spec2">
        <div className="bkh-spec2__col bkh-spec2__col--l">{SPEC_LEFT.map((it, i) => item(it, i))}</div>
        <div className="bkh-spec2__pen" ref={penRef}>
          <img decoding="async" src="/media/img/pen-v5-hornbill-main-1130.png" alt="Beaklet The Hornbill" />
          <em className="bkh-spec2__script">The Hornbill</em>
        </div>
        <div className="bkh-spec2__col bkh-spec2__col--r">{SPEC_RIGHT.map((it, i) => item(it, i + SPEC_LEFT.length))}</div>
      </div>
      <p className="bkh-spec2__hint">Tap a detail to look closer. Drag the Beaklet to turn it around.</p>
      <Link to="/shop/" className="bkh-special__cta">Discover your Beaklet</Link>
    </section>
  );
}
