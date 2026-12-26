import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { HERO_SCENES, HERO_LINE, HERO_LEDE } from '../../content/home.js';
import { prefersReducedMotion } from '../../lib/format.js';
import { useHeroPhone, useHeroWatching, useHeroPlayback } from '../../hooks/useHeroFilms.js';

const SLIDE_MS = 7500; // the clips are 8s long; leave before the loop point
const LOAD_AHEAD_MS = 3000; // fetch the next film this long before the change, so phones don't download two at once
const film = (key, phone) => `/media/videos/${key}-${phone ? 'phone' : 'desktop'}.mp4`;
const cover = (key, phone) => `/media/videos/${key}-${phone ? 'phone' : 'desktop'}-cover.webp`;

/** Full-screen hero: three city films, chapter buttons, sound button, auto-advance. */
export default function Hero() {
  const heroRef = useRef(null);
  const stageRef = useRef(null);
  const videos = useRef([]);
  const touchX = useRef(null);
  const phone = useHeroPhone();
  const watching = useHeroWatching(stageRef);

  const [cur, setCur] = useState(0);
  const [unmuted, setUnmuted] = useState(false);
  // A scene only gets a film address once it is (or is about to be) shown; it keeps it afterwards.
  const [started, setStarted] = useState(() => new Set([0]));
  const [failed, setFailed] = useState(() => new Set());

  const count = HERO_SCENES.length;
  const scene = HERO_SCENES[cur];

  const start = useCallback((i) => setStarted((s) => (s.has(i) ? s : new Set(s).add(i))), []);
  useEffect(() => start(cur), [cur, start]);

  useHeroPlayback(videos, cur, unmuted, watching, phone);

  // Slide on to the next city every 7.5 s while the hero can be seen. Any change of scene restarts the clock.
  useEffect(() => {
    if (!watching) return undefined;
    const load = setTimeout(() => start((cur + 1) % count), SLIDE_MS - LOAD_AHEAD_MS);
    const t = setInterval(() => setCur((c) => (c + 1) % count), SLIDE_MS);
    return () => {
      clearTimeout(load);
      clearInterval(t);
    };
  }, [cur, watching, count, start]);

  // Entrance: headline slides up, then the button and chapters fade in.
  useEffect(() => {
    const root = heroRef.current;
    if (!root || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo('.bklp__l1 .bklp__word', { yPercent: 115 }, { yPercent: 0, duration: 1, clearProps: 'transform' }, 0.2)
        .fromTo(['.bklp__plate', '.bklp__chapters'], { autoAlpha: 0, y: 16 },
          { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.12, clearProps: 'transform,opacity,visibility' }, 0.9);
    }, root);
    return () => ctx.revert();
  }, []);

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 45) setCur((c) => (c + (dx < 0 ? 1 : count - 1)) % count);
  };

  return (
    <section
      className="bklp bk-clean"
      ref={heroRef}
      style={{ '--ink': scene.clean, '--bklp-ink': scene.ink }}
    >
      <div className="bklp__stage" id="bklp-stage" ref={stageRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {HERO_SCENES.map((s, i) => {
          const poster = cover(s.key, phone);
          return (
            <div className={`bklp__scene${i === cur ? ' on' : ''}`} data-key={s.key} key={s.key}>
              <div className="bklp__artwrap" style={{ backgroundImage: `url(${poster})` }}>
                <video
                  className="bklp__art"
                  ref={(el) => { videos.current[i] = el; }}
                  // the shown film needs its address in this same render, or play() runs before there is anything to play
                  src={(i === cur || started.has(i)) && !failed.has(i) ? film(s.key, phone) : undefined}
                  poster={poster}
                  autoPlay={i === 0}
                  muted
                  loop
                  playsInline
                  disablePictureInPicture
                  preload={i === 0 || started.has(i) ? 'auto' : 'none'}
                  aria-label={s.name}
                  onError={() => setFailed((f) => (f.has(i) ? f : new Set(f).add(i)))}
                />
              </div>
              <div className="bklp__grade" style={{ display: 'none' }} />
              <div className="bklp__rays" style={{ display: 'none' }} />
            </div>
          );
        })}
        <canvas className="bklp__fx bklp__fx--back" id="bklp-fx" aria-hidden="true" />
        <canvas className="bklp__fx bklp__fx--front" id="bklp-fx2" aria-hidden="true" />
        <div className="bklp__scrim" aria-hidden="true" />
        <div className="bklp__wipe" id="bklp-wipe" aria-hidden="true" />
      </div>
      <div className="bklp__block">
        <h1 className="bklp__title bklp__title--city">
          <span className="bklp__l1"><span className="bklp__word" id="bklp-line">{HERO_LINE}</span></span>
        </h1>
        <p className="bklp__lede">{HERO_LEDE}<Link to="/shop/">Discover your Beaklet</Link></p>
        <Link className="bklp__plate" id="bklp-plate" to={scene.href} data-ink={scene.ink}>
          <em id="bklp-cta">{scene.cta} &rarr;</em>
        </Link>
      </div>
      <div className="bklp__chapters" id="bklp-chapters" role="tablist" aria-label="Cities">
        {HERO_SCENES.map((s, i) => (
          <button className={`bklp__ch${i === cur ? ' on' : ''}`} type="button" key={s.key} onClick={() => setCur(i)}>
            <i>0{i + 1}</i>{s.name.toUpperCase()}<span className="bklp__chbar"><span /></span>
          </button>
        ))}
      </div>
      <button
        className={`bklp__mute${unmuted ? ' is-on' : ''}`}
        id="bklp-mute"
        type="button"
        aria-label={unmuted ? 'Mute the city' : 'Hear the city'}
        aria-pressed={unmuted}
        onClick={() => setUnmuted((u) => !u)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11 5.5 6.5 9H3.5v6h3L11 18.5z" />
          <g className="bklp__mute-on"><path d="M15.5 9.2a4 4 0 0 1 0 5.6" /><path d="M18 6.8a7.4 7.4 0 0 1 0 10.4" /></g>
          <g className="bklp__mute-off"><path d="M15.5 9.5 20 14.5M20 9.5l-4.5 5" /></g>
        </svg>
      </button>
    </section>
  );
}
