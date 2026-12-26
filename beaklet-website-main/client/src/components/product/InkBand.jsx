import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useInkCanvas } from '../../hooks/useInkCanvas.js';

/**
 * "Write with <city>." Draw a line or type a thought in the edition's ink,
 * then download it as a postcard.
 */
export default function InkBand({ ink }) {
  const { city, swatches, prompt } = ink;
  const bandRef = useRef(null);
  const canvasRef = useRef(null);
  const typedRef = useRef(null);
  const inputRef = useRef(null);
  const colorRef = useRef(swatches[0]);
  const letterColors = useRef([]); // each typed letter keeps the ink it was typed in
  const prevLen = useRef(0);
  const needTimer = useRef(null);

  const [color, setColor] = useState(swatches[0]);
  const [mode, setMode] = useState('draw'); // drawing first, typing second
  const [text, setText] = useState('');
  const [wrote, setWrote] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [need, setNeed] = useState('');

  const { clear: clearCanvas, refit } = useInkCanvas(canvasRef, colorRef, setWrote);

  useEffect(() => () => clearTimeout(needTimer.current), []);

  const pickColor = (c) => {
    colorRef.current = c;
    setColor(c);
  };

  const changeMode = (m) => {
    setMode(m);
    setShowPrompt(false);
    if (m === 'draw') setTimeout(refit, 60); // the canvas was hidden while typing
    if (m === 'type') setTimeout(() => inputRef.current && inputRef.current.focus(), 60);
  };

  // Typing: letters ink in one at a time.
  const onType = (e) => {
    const val = e.target.value;
    if (val.length > letterColors.current.length) {
      for (let i = letterColors.current.length; i < val.length; i += 1) letterColors.current[i] = colorRef.current;
    } else {
      letterColors.current.length = val.length;
    }
    setText(val);
  };
  useEffect(() => {
    const box = typedRef.current;
    const from = prevLen.current;
    prevLen.current = text.length;
    if (!box || text.length <= from) return undefined;
    const fresh = Array.from(box.children).slice(from);
    gsap.fromTo(fresh, { autoAlpha: 0, y: 8, rotate: 5, scale: 1.25 }, { autoAlpha: 1, y: 0, rotate: 0, scale: 1, duration: 0.35, ease: 'back.out(2)' });
    return () => gsap.killTweensOf(fresh);
  }, [text]);

  const clearPage = () => {
    clearCanvas();
    letterColors.current = [];
    prevLen.current = 0;
    setText('');
    setShowPrompt(true);
  };

  const blank = mode === 'draw' ? !wrote : !text.trim();

  const savePostcard = () => {
    if (blank) {
      setNeed('Write something first.');
      clearTimeout(needTimer.current);
      needTimer.current = setTimeout(() => setNeed(''), 2600);
      if (mode === 'type' && inputRef.current) inputRef.current.focus();
      return;
    }
    const W = 1200;
    const H = 675;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#e8e2d5';
    for (let y = 78; y < H - 40; y += 78) {
      ctx.beginPath(); ctx.moveTo(56, y); ctx.lineTo(W - 56, y); ctx.stroke();
    }
    // faint edition map in the corner, taken from this page's own culture section
    const scope = bandRef.current && bandRef.current.closest('main');
    const art = scope && scope.querySelector('.bk-map img');
    if (art && art.complete && art.naturalWidth) {
      try {
        ctx.globalAlpha = 0.14;
        const aw = W * 0.5;
        const ah = aw / (art.naturalWidth / art.naturalHeight);
        ctx.drawImage(art, W - aw - 40, H - ah - 40, aw, ah);
      } catch (err) { /* cross-origin safe-guard */ }
      ctx.globalAlpha = 1;
    }
    if (mode === 'draw' && canvasRef.current) {
      ctx.drawImage(canvasRef.current, 0, 0, W, H);
    } else {
      ctx.font = '64px "WindSong", cursive';
      const input = inputRef.current;
      const value = text || (input && input.placeholder) || 'Write your story…';
      // letters keep their own ink, laid out one after another
      const maxW = W - 140;
      const total = ctx.measureText(value).width;
      const scale = total > maxW ? maxW / total : 1;
      ctx.save();
      ctx.translate(70, H / 2);
      ctx.scale(scale, 1);
      let x = 0;
      Array.from(value).forEach((ch, i) => {
        ctx.fillStyle = letterColors.current[i] || colorRef.current;
        ctx.fillText(ch, x, 0);
        x += ctx.measureText(ch).width;
      });
      ctx.restore();
    }
    ctx.font = '600 17px Urbanist, sans-serif';
    ctx.fillStyle = '#8b8e94';
    ctx.fillText(`BEAKLET · a postcard from ${city.trim()}`, 70, H - 44);
    const a = document.createElement('a');
    a.download = 'beaklet-postcard.png';
    a.href = out.toDataURL('image/png');
    a.click();
  };

  const typedChars = Array.from(text);

  return (
    <section
      className={`bkp-inkband ${mode === 'type' ? 'bk-mode-type' : 'bk-mode-draw'}`}
      ref={bandRef}
    >
      <div className="bk-ink" data-city={city}>
        <div>
          <p className="bk-ink__eyebrow">A little space for a thought</p>
          <h2 className="bk-ink__title">Write with {city}.</h2>
          <p className="bk-ink__hint">Choose a colour. Try a line. See where it takes you.</p>
          <div className="bk-swatches">
            {swatches.map((c) => (
              <button
                key={c}
                type="button"
                className={`bk-swatch${color === c ? ' on' : ''}`}
                data-ink={c}
                style={{ background: c, color: c }}
                aria-label="Ink colour"
                onClick={() => pickColor(c)}
              />
            ))}
          </div>
          <div className="bk-ink__controls">
            <div className="bk-modes">
              <button type="button" className={`bk-mode${mode === 'draw' ? ' on' : ''}`} data-mode="draw" onClick={() => changeMode('draw')}>Draw it</button>
              <button type="button" className={`bk-mode${mode === 'type' ? ' on' : ''}`} data-mode="type" onClick={() => changeMode('type')}>Type it</button>
            </div>
            <button type="button" className="bk-ink__clear" onClick={clearPage}>Clear page</button>
            <button type="button" className={`bk-ink__save${blank ? ' is-blank' : ''}`} aria-disabled={blank ? 'true' : 'false'} onClick={savePostcard}>
              Download postcard
            </button>
            <a className="bk-ink__dm" href="https://ig.me/m/official.beaklet" target="_blank" rel="noopener noreferrer">DM us on Instagram</a>
            {need && <p className="bk-ink__need" role="status">{need}</p>}
          </div>
        </div>
        <div className="bk-ink__paper">
          <canvas className="bk-ink__canvas" ref={canvasRef} />
          <div className="bk-typed" aria-hidden="true" ref={typedRef}>
            {typedChars.map((ch, i) => (
              <span key={i} style={{ color: letterColors.current[i] || color, ...(ch === ' ' ? { width: '0.32em' } : null) }}>{ch}</span>
            ))}
          </div>
          <input
            className="bk-typein"
            type="text"
            maxLength={60}
            placeholder={prompt}
            aria-label={prompt}
            value={text}
            onChange={onType}
            ref={inputRef}
          />
          <div className="bk-ink__placeholder" style={{ opacity: showPrompt && !wrote ? '' : 0 }}>{prompt}</div>
        </div>
      </div>
    </section>
  );
}
