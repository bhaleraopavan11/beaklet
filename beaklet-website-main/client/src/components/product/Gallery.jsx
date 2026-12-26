import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useZoom } from '../../hooks/useZoom.js';
import { usePdpEchoFit } from '../../hooks/usePdpEchoFit.js';
import { FullscreenViewer, InlineViewer } from './PenViewer.jsx';

/**
 * Left side of the hero: the photo stage (echo word, zoom, 3D pen) and its thumbnails.
 * The "360" chip shows the turnable 3D pen; any photo thumbnail drops back to stills.
 */
export default function Gallery({ edition, product, reduced }) {
  const stageRef = useRef(null);
  const imgRef = useRef(null);
  const echoRef = useRef(null);
  const swapping = useRef(false);
  const [active, setActive] = useState(0);
  const [view, setView] = useState('3d'); // '3d' | 'photo'
  const [modelReady, setModelReady] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);

  const shot = edition.gallery[active];
  const live = view === '3d' && modelReady;
  const glb = product.model3d;

  useZoom(stageRef, imgRef, shot.zoom);
  usePdpEchoFit(echoRef, stageRef, edition.echo);
  useEffect(() => () => { if (imgRef.current) gsap.killTweensOf(imgRef.current); }, []);

  // Ink-blot swap: the photo closes through a circle, changes, then floods back in.
  const pick = (i) => {
    setView('photo');
    if (i === active) return;
    const img = imgRef.current;
    if (reduced || !img) { setActive(i); return; }
    swapping.current = true;
    gsap.to(img, { clipPath: 'circle(0% at 50% 55%)', duration: 0.28, ease: 'power2.in', onComplete: () => setActive(i) });
  };
  const onLoad = () => {
    if (!swapping.current || !imgRef.current) return;
    swapping.current = false;
    gsap.fromTo(imgRef.current, { clipPath: 'circle(0% at 50% 55%)' }, { clipPath: 'circle(75% at 50% 50%)', duration: 0.7, ease: 'power2.out' });
  };

  return (
    <div className="bkp-hero__gallery">
      <div
        className={`bkp-hero__stage${live ? ' bk3d-live' : ''}`}
        ref={stageRef}
        style={edition.stageImage ? { backgroundImage: `linear-gradient(rgba(255,253,249,.78), rgba(255,253,249,.82)), url('${edition.stageImage}')` } : undefined}
      >
        <span className="bkp-echo" aria-hidden="true" ref={echoRef}>{edition.echo}</span>
        <button type="button" className="bkp-hero__zoom" aria-label="Zoom">&#8981;</button>
        <img id="bkp-main-img" ref={imgRef} src={shot.full} alt={edition.alt} fetchpriority="high" decoding="async" onLoad={onLoad} />
        {!modelFailed && glb && (
          <InlineViewer src={glb} onReady={() => setModelReady(true)} onFail={() => { setModelFailed(true); setView('photo'); }} />
        )}
        {!modelFailed && glb && <FullscreenViewer src={glb} />}
      </div>
      <div className="bkp-hero__thumbs">
        {!modelFailed && glb && (
          <button type="button" className={`bkp-thumb bkp-thumb--3d${view === '3d' ? ' on' : ''}`} onClick={() => setView('3d')}>
            <span>360&deg;</span>
          </button>
        )}
        {edition.gallery.map((g, i) => (
          <button
            type="button"
            key={g.full}
            className={`bkp-thumb${view === 'photo' && i === active ? ' on' : ''}`}
            onClick={() => pick(i)}
          >
            <img src={g.thumb} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}
