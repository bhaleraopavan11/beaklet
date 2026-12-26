import { tick } from '../../hooks/sound.js';
import { CRAFT } from '../../content/editions.js';

/** "Get to know the little details": four small cards over a watercolour. */
export default function Craft({ reduced }) {
  return (
    <section className="bkp-craft" style={{ backgroundImage: `url('${CRAFT.background}')` }}>
      <div className="bkp-craft__inner">
        <p className="bkp-eyebrow bkp-eyebrow--gold">{CRAFT.eyebrow}</p>
        <h2 className="bkp-craft__h">
          Get to know<br />
          {'\n'}the little details.
          {!reduced && (
            <svg className="bk-underline" viewBox="0 0 220 12">
              <path d="M4,8 Q60,2 110,7 T216,5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          )}
        </h2>
        <div className="bkp-craft__cards">
          {CRAFT.cards.map((c) => (
            <div className="bkp-card" data-sfx="tick" onMouseEnter={tick} key={c.title}>
              <span className="bkp-card__ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {c.paths.map((d) => <path d={d} key={d} />)}
                </svg>
              </span>
              <h4>{c.title}</h4>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
