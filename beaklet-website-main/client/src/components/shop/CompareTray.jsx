import { Fragment, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useBodyClass } from '../../hooks/useBodyClass.js';
import { useDialog } from '../../hooks/useDialog.js';
import { inr } from '../../lib/format.js';

/**
 * The compare tray: a pill at the bottom of the screen ("2 Beaklets to compare") and, when
 * "Compare" is pressed, a table of the chosen pens side by side.
 *
 * @param {object[]} items     the pens being compared (already looked up)
 * @param {function} onRemove  remove one pen (by slug)
 * @param {function} onClear   empty the tray
 */
export default function CompareTray({ items, onRemove, onClear }) {
  const [open, setOpen] = useState(false);
  const showing = open && items.length > 0;
  useBodyClass('bkcmp-open', showing);
  const panel = useRef(null);
  useDialog(panel, showing, () => setOpen(false));

  if (!items.length) return null;
  const n = items.length;

  // Availability, nib and weight rows were removed on the old site: they were hard-coded claims.
  const rows = [
    ['Edition', (p) => p.city],
    ['Price', (p) => inr(p.pricePaise)],
  ];

  return createPortal(
    <>
      <div className="bkcmp-bar">
        <span>{n} Beaklet{n > 1 ? 's' : ''} to compare</span>
        <button className="bkcmp-bar__view" onClick={() => setOpen(true)}>Compare</button>
        <button className="bkcmp-bar__clear" aria-label="Clear" onClick={() => { setOpen(false); onClear(); }}>&times;</button>
      </div>
      {showing && (
        <div className="bkcmp" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="bkcmp__panel" ref={panel} role="dialog" aria-modal="true" aria-label="Compare Beaklets">
            <button className="bkcmp__close" aria-label="Close" onClick={() => setOpen(false)}>&times;</button>
            <h3>Compare Beaklets</h3>
            <div className="bkcmp__grid" style={{ gridTemplateColumns: `120px repeat(${n},1fr)` }}>
              <div className="bkcmp__cell bkcmp__cell--h" />
              {items.map((p) => (
                <div className="bkcmp__cell bkcmp__head" key={p.slug}>
                  <Link to={`/product/${p.slug}/`} style={{ backgroundImage: `url('${p.images.main}')` }} onClick={() => setOpen(false)} />
                  <strong>{p.name}</strong>
                  <button className="bkcmp__rm" data-slug={p.slug} onClick={() => onRemove(p.slug)}>Remove</button>
                </div>
              ))}
              {rows.map(([label, get]) => (
                <Fragment key={label}>
                  <div className="bkcmp__cell bkcmp__cell--h">{label}</div>
                  {items.map((p) => (
                    <div className="bkcmp__cell" key={p.slug}>{get(p)}</div>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
