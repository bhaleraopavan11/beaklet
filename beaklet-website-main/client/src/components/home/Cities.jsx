import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CITY_PANELS, NOTIFY_OK, NOTIFY_ERR } from '../../content/home.js';
import { api } from '../../lib/api.js';

/** "Leave your email" box under the city panels. */
function NotifyBox() {
  const [email, setEmail] = useState('');
  const [trap, setTrap] = useState(''); // hidden field: only bots fill it in
  const [state, setState] = useState('idle'); // idle | busy | ok | err

  const submit = async (e) => {
    e.preventDefault();
    setState('busy');
    if (trap) { setState('ok'); return; } // a bot: look successful, send nothing
    try {
      await api.subscribe(email, 'launch');
      setState('ok');
    } catch {
      setState('err');
    }
  };

  return (
    <div className="bkp-notify bkh-notify">
      <p className="bkp-notify__h">More Beaklets are launching soon.</p>
      <p className="bkp-notify__p">Leave your email and we will write to you the day the next one is ready to order.</p>
      <form className="bkp-notify__form" onSubmit={submit} hidden={state === 'ok'}>
        <input
          type="text"
          name="bk_hp"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="bkp-notify__hp"
        />
        <input
          type="email"
          name="email"
          required
          placeholder="you@example.com"
          aria-label="Your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" disabled={state === 'busy'}>{state === 'busy' ? 'One moment…' : 'Notify me'}</button>
      </form>
      <p className="bkp-notify__ok" hidden={state !== 'ok'}>{NOTIFY_OK}</p>
      <p className="bkp-notify__err" hidden={state !== 'err'}>{NOTIFY_ERR}</p>
    </div>
  );
}

export default function Cities() {
  const [showAll, setShowAll] = useState(false); // the other "Coming soon" panels
  const [rest, setRest] = useState(null); // where "Show less" was clicked

  // After "Show less" the panel is still under the pointer and would stay open. Ignore the pointer
  // until it moves, so the panels fold back to their resting shape.
  useEffect(() => {
    if (!rest) return undefined;
    const wake = (e) => {
      if (e.type === 'pointerdown' || Math.hypot(e.clientX - rest.x, e.clientY - rest.y) > 40) setRest(null);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
    };
  }, [rest]);

  const toggle = (e) => {
    // e.detail is 0 for the keyboard, which keeps its focus where it is
    if (showAll && e.detail) {
      e.currentTarget.blur();
      setRest({ x: e.clientX, y: e.clientY });
    }
    setShowAll((v) => !v);
  };

  return (
    <section className="bkh-cities">
      <div className="bkh-cities__head">
        <p className="bkh-eyebrow">The Collection</p>
        <h2 className="bkh-cities__h">Seven places.</h2>
        <p className="bkh-script">Seven ways of seeing.</p>
      </div>
      <div className={rest ? 'bkh-panels bkh-panels--rest' : 'bkh-panels'}>
        {CITY_PANELS.filter((p) => showAll || !p.more).map((p) => {
          const inner = (
            <>
              <img src={p.img} alt={p.soon ? 'Coming soon' : p.alt} loading="lazy" decoding="async" />
              <span className="bkh-panel__n">{p.n}</span>
              <span className="bkh-panel__label">
                <strong>{p.soon ? 'Coming soon' : p.title}</strong>
                {!p.soon && <span>{p.cta}</span>}
                {p.cta && p.soon && (
                  <span>
                    <button type="button" className="bkh-panel__btn" aria-expanded={showAll} onClick={toggle}>
                      {showAll ? 'SHOW LESS ←' : p.cta}
                    </button>
                  </span>
                )}
              </span>
            </>
          );
          if (!p.soon) return <Link className="bkh-panel" to={p.href} key={p.n}>{inner}</Link>;
          return (
            <div className={p.more ? 'bkh-panel bkh-panel--soon bkh-panel--more' : 'bkh-panel bkh-panel--soon'} tabIndex={0} key={p.n}>
              {inner}
            </div>
          );
        })}
      </div>
      <NotifyBox />
    </section>
  );
}
