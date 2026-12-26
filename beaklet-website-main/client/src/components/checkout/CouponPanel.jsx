import { useEffect, useState } from 'react';
import { Chevron } from './icons.jsx';

/** "Add coupons": opens a code box. One coupon per order, so a new code replaces the old one. */
export default function CouponPanel({ code, quote, loading, onApply }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const applied = quote?.coupon?.code;
  const problem = code && !applied ? quote?.couponError : '';

  // a code that did not work must be visible, not hidden in a closed panel
  useEffect(() => {
    if (problem) setOpen(true);
  }, [problem]);

  const apply = () => {
    const next = draft.trim().toUpperCase();
    if (next) {
      onApply(next);
      setDraft('');
    }
  };

  return (
    <div className="wc-block-components-panel bkco-coupon">
      <button type="button" className="wc-block-components-panel__button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Add coupons
        <Chevron up={open} />
      </button>
      {open && (
        <div className="bkco-coupon__body">
          <div className="bkco-coupon__row">
            <div className="bkco-float">
              <input
                id="bkco-code"
                type="text"
                placeholder=" "
                value={draft}
                autoCapitalize="characters"
                onChange={(e) => setDraft(e.target.value)}
                // this sits inside the checkout form, so Enter must apply the code, not place the order
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    apply();
                  }
                }}
              />
              <label htmlFor="bkco-code">Enter code</label>
            </div>
            <button type="button" className="bkco-coupon__apply" disabled={!draft.trim() || loading} onClick={apply}>Apply</button>
          </div>
          <p className="bkco-err" role="alert">{problem}</p>
        </div>
      )}
      {code && (applied || problem) && (
        <p className="bkco-chip">
          <span>{applied || code}</span>
          <button type="button" aria-label={`Remove coupon ${applied || code}`} onClick={() => onApply('')}>&times;</button>
        </p>
      )}
    </div>
  );
}
