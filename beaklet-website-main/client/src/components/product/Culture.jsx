import { Fragment, useEffect, useRef, useState } from 'react';
import MapSound from './MapSound.jsx';

/**
 * "The inspiration": the edition's story and its hand-drawn map.
 * Point at (or tap) a spot and it lights up while the rest of the art fades back.
 */
export default function Culture({ culture, reduced }) {
  const { heading, paragraphs, map, mapAlt, zones, spots, soundWord = 'city' } = culture;
  const mapRef = useRef(null);
  const lastPointer = useRef('mouse');
  const [lit, setLit] = useState(null);

  // Nothing stays lit once the map scrolls out of view.
  useEffect(() => {
    const el = mapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) setLit(null);
    }, { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const spotOf = (target) => {
    const el = target.closest && target.closest('[data-i]');
    return el ? Number(el.dataset.i) : null;
  };
  const onOver = (e) => {
    if (e.pointerType !== 'mouse') return;
    setLit(spotOf(e.target));
  };
  const onLeave = (e) => { if (e.pointerType === 'mouse') setLit(null); };
  const onDown = (e) => { lastPointer.current = e.pointerType; };
  // touch has no hover: tap a spot to read it, tap again to close
  const onClick = (e) => {
    if (lastPointer.current === 'mouse') return;
    const i = spotOf(e.target);
    setLit((cur) => (i === null || cur === i ? null : i));
  };

  const active = lit !== null ? spots[lit] : null;
  const artStyle = active ? { '--x': active.x, '--y': active.y } : undefined;

  return (
    <section className="bkp-culture">
      <div className="bk-culture-wrap bk-culture-wrap--selfframed">
        <div className="bkp-culture__head">
          <div>
            <p className="bkp-eyebrow bkp-eyebrow--teal">The inspiration</p>
            <h2 className="bkp-culture__h">
              {heading}
              {!reduced && (
                <svg className="bk-underline" viewBox="0 0 220 12">
                  <path d="M4,8 Q60,2 110,7 T216,5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              )}
            </h2>
          </div>
          <div>
            {paragraphs.map((p) => (
              <p className="bkp-culture__p" key={p}>{p}</p>
            ))}
          </div>
        </div>
        <div className="bk-map" ref={mapRef}>
          <div
            className={`bk-map__art${active ? ' is-lit' : ''}`}
            style={artStyle}
            onPointerOver={onOver}
            onPointerLeave={onLeave}
            onPointerDown={onDown}
            onClick={onClick}
          >
            <img src={map} alt={mapAlt} loading="lazy" />
            <span className="bk-map__dim" aria-hidden="true" />
            {zones.map((z, i) => (
              <span key={z.zone} className="bk-zone" data-i={i} data-zone={z.zone} style={z.style} aria-hidden="true" />
            ))}
            {spots.map((s, i) => (
              <Fragment key={s.title}>
                <button
                  className={`bk-pin${lit === i ? ' is-on' : ''}`}
                  type="button"
                  data-i={i}
                  style={{ '--x': s.x, '--y': s.y, '--d': s.d }}
                  aria-label={s.title}
                  aria-describedby={`bk-spot-${i}`}
                  onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setLit(i); }}
                  onBlur={() => { if (lit === i && lastPointer.current === 'mouse') setLit(null); }}
                >
                  <i aria-hidden="true" />
                </button>
                <span
                  className={`bk-pin__card${s.mod ? ` bk-pin__card--${s.mod}` : ''}${lit === i ? ' is-on' : ''}`}
                  id={`bk-spot-${i}`}
                  role="tooltip"
                  style={{ '--x': s.x, '--y': s.y }}
                >
                  <b>{s.title}</b><span>{s.text}</span>
                </span>
              </Fragment>
            ))}
          </div>
          <p className="bk-map__cap" aria-hidden="true">
            {active && (
              <>
                <b>{active.title}</b><span>{active.text}</span>
              </>
            )}
          </p>
          <MapSound zone={active ? zones[lit]?.zone : null} city={soundWord} />
        </div>
      </div>
    </section>
  );
}
