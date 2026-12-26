import { useEffect, useRef, useState } from 'react';
import { SORT_OPTIONS } from '../../content/shop.js';

/**
 * "Sort" in the shop toolbar: one button (one Tab stop) that opens a list.
 * Arrow keys, Home and End move through the list, Enter or Space picks, Escape closes.
 */
export default function SortMenu({ value, onChange }) {
  const wrap = useRef(null);
  const button = useRef(null);
  const list = useRef(null);
  const [open, setOpen] = useState(false);
  const current = SORT_OPTIONS.find((o) => o.value === value) || SORT_OPTIONS[0];

  // Opening moves focus to the chosen option.
  useEffect(() => {
    if (open) list.current.querySelector('[aria-selected="true"]')?.focus();
  }, [open]);

  // Close when the visitor clicks anywhere outside the menu.
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, [open]);

  // Close and put focus back on the button.
  const close = () => {
    button.current.focus();
    setOpen(false);
  };
  const pick = (v) => {
    onChange(v);
    close();
  };

  const onButtonKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const onListKey = (e) => {
    if (e.key === 'Tab') { close(); return; } // not prevented: Tab carries on from the button
    const items = [...list.current.children];
    const at = items.indexOf(e.target);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to !== undefined) items[(to + items.length) % items.length].focus();
    else if (e.key === 'Enter' || e.key === ' ') pick(SORT_OPTIONS[at].value);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
  };

  return (
    <div className={'bks-sortwrap bks-sortwrap--menu' + (open ? ' open' : '')} ref={wrap}>
      <button
        type="button"
        className="bks-sortbtn"
        ref={button}
        aria-haspopup="listbox"
        aria-expanded={open ? 'true' : 'false'}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onButtonKey}
      >
        <span>Sort</span><b>{current.label}</b>
      </button>
      <ul className="bks-sortmenu" role="listbox" aria-label="Sort by" ref={list} hidden={!open} onKeyDown={onListKey}>
        {SORT_OPTIONS.map((o) => (
          <li
            key={o.value}
            role="option"
            tabIndex={-1}
            data-v={o.value}
            aria-selected={o.value === value ? 'true' : 'false'}
            onClick={() => pick(o.value)}
          >
            {o.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
