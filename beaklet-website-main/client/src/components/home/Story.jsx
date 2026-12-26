import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MAP_ARCS, MAP_CITIES } from '../../content/home.js';
import { prefersReducedMotion } from '../../lib/format.js';

gsap.registerPlugin(ScrollTrigger);

const Pulse = ({ c }) => (
  <>
    <circle className="bkw-pulse" cx={c.cx} cy={c.cy} r="1.1" fill={c.color} opacity="0.35">
      <animate attributeName="r" from="1.1" to="2.7" dur="2.2s" begin="0s" repeatCount="indefinite" />
      <animate attributeName="opacity" from="0.35" to="0" dur="2.2s" begin="0s" repeatCount="indefinite" />
    </circle>
    <circle className="bkw-dot" cx={c.cx} cy={c.cy} r="1.1" fill={c.color} />
  </>
);

/** "The world has a few things to say" and the map of cities. */
export default function Story() {
  const worldRef = useRef(null);
  const [city, setCity] = useState(null);
  const touch = useRef(false);

  useEffect(() => { touch.current = window.matchMedia('(hover: none)').matches; }, []);

  // Tapping anywhere outside the map closes an open card (touch screens).
  useEffect(() => {
    const onDoc = (e) => {
      if (touch.current && worldRef.current && !worldRef.current.contains(e.target)) setCity(null);
    };
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, []);

  // The arcs draw in from Mumbai and the pins fade up when the map scrolls into view.
  useEffect(() => {
    const world = worldRef.current;
    if (!world) return undefined;
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      world.classList.add('is-in');
      return () => world.classList.remove('is-in');
    }
    const io = new IntersectionObserver((en) => {
      if (en[0].isIntersecting) { world.classList.add('is-in'); io.disconnect(); }
    }, { threshold: 0.35 });
    io.observe(world);
    const ctx = gsap.context(() => {
      gsap.set('.bkw-arc', { strokeDasharray: 1, strokeDashoffset: 1 });
      gsap.to('.bkw-arc', {
        strokeDashoffset: 0, duration: 1.3, stagger: 0.16, ease: 'power2.out',
        scrollTrigger: { trigger: world, start: 'top 78%', once: true },
      });
      gsap.fromTo('.bkw-city', { autoAlpha: 0, y: 6 }, {
        autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out',
        scrollTrigger: { trigger: world, start: 'top 78%', once: true },
      });
    }, world);
    return () => {
      io.disconnect();
      ctx.revert();
      world.classList.remove('is-in');
    };
  }, []);

  // Mouse: hover shows the card. Touch: first tap shows it, a second tap follows the link.
  const pinProps = (k) => ({
    onMouseEnter: () => { if (!touch.current) setCity(k); },
    onFocus: () => setCity(k),
    onClick: (e) => { if (touch.current && city !== k) { e.preventDefault(); setCity(k); } },
  });

  return (
    <section className="bkh-story">
      <div className="bkh-story__row">
        <h3>The world has a few things to say.</h3>
        <div>
          <p>Kyoto stays with a falling petal. Santorini joins blue domes to white steps. Five more cities are on their way.</p>
          <p>Seven places. Seven ways of seeing. Pick up a Beaklet. What do you notice?</p>
        </div>
      </div>
      <div className="bkh-world" id="bkh-world" ref={worldRef} onMouseLeave={() => { if (!touch.current) setCity(null); }}>
        <img decoding="async" className="bkh-world__base" src="/media/brand/world-dots.svg" alt="" aria-hidden="true" loading="lazy" />
        <svg className="bkh-world__net" viewBox="0 0 198 100" preserveAspectRatio="xMidYMid meet" aria-label="Beaklet cities around the world">
          <defs>
            <linearGradient id="bkw-arcg" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#B79B6E" stopOpacity="0" />
              <stop offset="12%" stopColor="#B79B6E" stopOpacity="0.85" />
              <stop offset="88%" stopColor="#B79B6E" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#B79B6E" stopOpacity="0" />
            </linearGradient>
          </defs>
          {MAP_ARCS.map((d) => (
            <path className="bkw-arc" d={d} fill="none" stroke="url(#bkw-arcg)" strokeWidth="0.28" pathLength="1" key={d} />
          ))}
          {MAP_CITIES.map((c) => {
            const cls = `bkw-city${c.soon ? ' bkw-city--soon' : ''}${c.up ? ' bkw-city--up' : ''}${city === c.key ? ' on' : ''}`;
            if (c.soon) {
              return (
                <g className={cls} data-city={c.key} aria-label="Coming soon" key={c.key} {...pinProps(c.key)}>
                  <circle cx={c.cx} cy={c.cy} r="4.6" fill="transparent" />
                  <Pulse c={c} />
                  <text x={c.tx} y={c.ty} textAnchor="middle">COMING SOON</text>
                </g>
              );
            }
            return (
              <Link className={cls} data-city={c.key} to={c.href} aria-label={c.label} key={c.key} {...pinProps(c.key)}>
                <circle cx={c.cx} cy={c.cy} r="4.6" fill="transparent" />
                <Pulse c={c} />
                <image className="bkw-pen" href={c.pen} x={c.penX} y={c.penY} width="11" height="15.4" aria-hidden="true" />
                <text x={c.tx} y={c.ty} textAnchor="middle">{c.text}</text>
              </Link>
            );
          })}
        </svg>
        <div className="bkw-cards">
          {MAP_CITIES.map((c) => {
            const on = city === c.key ? ' on' : '';
            if (c.soon) {
              return (
                <span className={`bkw-card bkw-card--soon${on}`} data-city={c.key} style={{ left: c.left, top: c.top }} key={c.key}>
                  <strong>Coming soon</strong>
                </span>
              );
            }
            return (
              <Link
                className={`bkw-card${c.cardEnd ? ' bkw-card--r' : ''}${on}`}
                data-city={c.key}
                to={c.href}
                style={{ left: c.left, top: c.top, '--ink': c.color }}
                tabIndex={-1}
                key={c.key}
              >
                <strong>{c.name}</strong><span>{c.blurb}</span><em>Explore &rarr;</em>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
