import { useCallback, useEffect, useRef } from 'react';
import { scratchEnd, scratchMove, scratchStart } from './sound.js';

/**
 * Freehand ink drawing on a <canvas> (the old setupInkCanvas).
 * Faster strokes draw thinner, like a real nib. Strokes already on the page keep their
 * colour; only what comes next takes a new one.
 *
 * @param {React.RefObject<HTMLCanvasElement>} canvasRef
 * @param {React.MutableRefObject<string>} colorRef  current ink colour, read on every stroke
 * @param {(wrote: boolean) => void} onWrote  called with true on the first stroke, false after clearing
 * @returns {{ clear: () => void, refit: () => void }}
 */
export function useInkCanvas(canvasRef, colorRef, onWrote) {
  const state = useRef({ wrote: false, resize: () => {} });
  const onWroteRef = useRef(onWrote);
  onWroteRef.current = onWrote;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const s = state.current;
    s.wrote = false;
    let drawing = false;
    let last = null;
    let imgTimer = null;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return; // hidden (typing mode): nothing to size
      const dpr = window.devicePixelRatio || 1;
      const snap = s.wrote ? canvas.toDataURL() : null;
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (snap) {
        const im = new Image();
        im.onload = () => ctx.drawImage(im, 0, 0, r.width, r.height);
        im.src = snap;
      }
    };
    s.resize = resize;
    resize();
    window.addEventListener('resize', resize);

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const start = (e) => {
      drawing = true;
      last = pos(e);
      scratchStart();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not capturable: fine */ }
      if (!s.wrote) {
        s.wrote = true;
        canvas.dataset.bkWrote = '1';
        onWroteRef.current(true);
      }
      e.preventDefault();
    };
    const move = (e) => {
      if (!drawing) return;
      const p = pos(e);
      const dist = Math.hypot(p.x - last.x, p.y - last.y);
      // ink-like variable width: faster stroke = thinner line
      ctx.strokeStyle = colorRef.current;
      ctx.lineWidth = Math.max(1.2, 4.2 - dist * 0.12);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      const mx = (last.x + p.x) / 2;
      const my = (last.y + p.y) / 2;
      ctx.quadraticCurveTo(last.x, last.y, mx, my);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
      scratchMove(dist);
      e.preventDefault();
    };
    const end = () => { drawing = false; scratchEnd(); };

    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    window.addEventListener('pointerup', end);

    return () => {
      clearTimeout(imgTimer);
      scratchEnd();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerup', end);
      canvas.removeEventListener('pointerdown', start);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', end);
      canvas.removeEventListener('pointercancel', end);
      s.resize = () => {};
    };
  }, [canvasRef, colorRef]);

  const clear = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    state.current.wrote = false;
    canvas.dataset.bkWrote = '';
    onWroteRef.current(false);
  }, [canvasRef]);

  const refit = useCallback(() => state.current.resize(), []);

  return { clear, refit };
}
