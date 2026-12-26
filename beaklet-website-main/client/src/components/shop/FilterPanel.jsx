import { useRef, useState } from 'react';
import { FILTER_SECTIONS, beakletsLine } from '../../content/shop.js';
import { useDialog } from '../../hooks/useDialog.js';

/**
 * The slide-in "Filter" panel: two accordion sections of checkboxes, a clear button
 * and a "Show N Beaklets" button that closes the panel.
 */
export default function FilterPanel({ open, onClose, filters, onCheck, onClear, shown }) {
  const [shut, setShut] = useState({}); // field -> true when the section is folded away
  const drawer = useRef(null);
  useDialog(drawer, open, onClose);

  return (
    <div className="bks-panel" inert={open ? undefined : ''}>
      <div className="bks-panel__back" onClick={onClose} />
      <aside className="bks-panel__body" ref={drawer} role="dialog" aria-modal="true" aria-label="Filters">
        <header className="bks-panel__head">
          <h3>Filter</h3>
          <button className="bks-panel__close" aria-label="Close" onClick={onClose}>&times;</button>
        </header>
        <div className="bks-panel__scroll">
          {FILTER_SECTIONS.map((sec) => (
            <section className="bks-fsec" data-open={shut[sec.field] ? '0' : '1'} key={sec.field}>
              <button className="bks-fsec__h" type="button" onClick={() => setShut((s) => ({ ...s, [sec.field]: !s[sec.field] }))}>
                {sec.title}<span />
              </button>
              <div className="bks-fsec__body">
                {sec.options.map((opt) => (
                  <label className="bks-check" key={opt.value}>
                    <input
                      type="checkbox"
                      data-f={sec.field}
                      value={opt.value}
                      checked={filters[sec.field].includes(opt.value)}
                      onChange={(e) => onCheck(sec.field, opt.value, e.target.checked)}
                    />{' '}
                    {opt.label}
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>
        <footer className="bks-panel__foot">
          <button className="bks-panel__clear" type="button" onClick={onClear}>Clear filters</button>
          <button className="bks-panel__apply" type="button" onClick={onClose}>{'Show ' + beakletsLine(shown)}</button>
        </footer>
      </aside>
    </div>
  );
}
