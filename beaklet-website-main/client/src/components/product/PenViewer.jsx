import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBodyClass } from '../../hooks/useBodyClass.js';
import { useDialog } from '../../hooks/useDialog.js';

/** Makes a <model-viewer> with the settings the old site used. Returns null if the library fails to load. */
async function makeViewer(src, { inline }) {
  await import('@google/model-viewer');
  const mv = document.createElement('model-viewer');
  mv.setAttribute('src', src);
  mv.setAttribute('camera-controls', '');
  mv.setAttribute('auto-rotate', '');
  mv.setAttribute('exposure', '1');
  mv.setAttribute('tone-mapping', 'neutral'); // colours match the client's hex codes
  mv.setAttribute('interaction-prompt', 'none');
  if (inline) {
    mv.className = 'bkp-mv';
    mv.setAttribute('disable-zoom', '');
    mv.setAttribute('auto-rotate-delay', '2500');
    mv.setAttribute('rotation-per-second', '12deg');
    mv.setAttribute('shadow-intensity', '0.6');
    mv.setAttribute('camera-orbit', '65deg 78deg auto');
  } else {
    mv.setAttribute('shadow-intensity', '0.7');
    mv.setAttribute('ar', '');
    mv.setAttribute('ar-modes', 'webxr scene-viewer quick-look');
  }
  return mv;
}

/**
 * The turnable 3D pen that replaces the hero photo once loaded.
 * Lives inside the stage; reports back when the model is ready (or failed).
 */
export function InlineViewer({ src, onReady, onFail }) {
  const host = useRef(null);
  useEffect(() => {
    if (!src || !host.current) return undefined;
    let cancelled = false;
    let mv = null;
    makeViewer(src, { inline: true })
      .then((el) => {
        if (cancelled) return;
        mv = el;
        mv.addEventListener('load', () => { if (!cancelled) onReady(); });
        mv.addEventListener('error', () => { if (!cancelled) onFail(); });
        host.current.appendChild(mv);
      })
      .catch(() => { if (!cancelled) onFail(); });
    return () => {
      cancelled = true;
      if (mv) mv.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
  // display: contents keeps the viewer positioned against the stage itself
  return <span ref={host} style={{ display: 'contents' }} />;
}

/** "Fullscreen · AR" button and the full-screen viewer it opens. */
export function FullscreenViewer({ src }) {
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const panel = useRef(null);
  useBodyClass('bk3d-on', open);

  // build the viewer the first time it is opened, and keep it for later
  useEffect(() => {
    if (!started || !panel.current) return undefined;
    let cancelled = false;
    let mv = null;
    makeViewer(src, { inline: false })
      .then((el) => {
        if (cancelled) return;
        mv = el;
        panel.current.appendChild(mv);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (mv) mv.remove();
    };
  }, [started, src]);

  useDialog(panel, open, () => setOpen(false));

  const show = () => { setStarted(true); setOpen(true); };

  return (
    <>
      <button type="button" className="bk3d-open" onClick={show}>Fullscreen · AR</button>
      {started && createPortal(
        <div className="bk3d" inert={open ? undefined : ''} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="bk3d__panel" ref={panel} role="dialog" aria-modal="true" aria-label="3D view of the pen">
            <button type="button" className="bk3d__close" aria-label="Close" onClick={() => setOpen(false)}>&times;</button>
            <div className="bk3d__hint">Drag to spin. Pinch or scroll to zoom.</div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
