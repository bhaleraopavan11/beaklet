import { inr2 } from '../../lib/format.js';

const Row = ({ label, value, strong }) => (
  <div className="wc-block-components-totals-item">
    <span className="wc-block-components-totals-item__label">{label}</span>
    <span className={`wc-block-components-totals-item__value${strong ? ' bkco-free' : ''}`}>{value}</span>
  </div>
);

/** "Including ₹x CGST, ₹x SGST" inside Maharashtra, "Including ₹x IGST" elsewhere. */
function taxLine(tax) {
  if (!tax) return '';
  if (tax.igstPaise) return `Including ${inr2(tax.igstPaise)} IGST`;
  if (tax.cgstPaise || tax.sgstPaise) return `Including ${inr2(tax.cgstPaise)} CGST, ${inr2(tax.sgstPaise)} SGST`;
  return '';
}

/** Money rows, straight from the server's quote. The old cart page leaves out the subtotal unless something changes it. */
export default function Totals({ quote, loading, error, totalLabel = 'Total', alwaysSubtotal = true }) {
  const money = (v) => (quote ? inr2(v) : '—');
  const changed = quote && (quote.discountPaise > 0 || quote.giftWrapPaise > 0);
  return (
    <div className={`bkco-totals${loading ? ' is-loading' : ''}`} aria-busy={loading}>
      <div className="bkco-totals__rows">
        {(alwaysSubtotal || changed) && <Row label="Subtotal" value={money(quote?.subtotalPaise)} />}
        {quote?.giftWrapPaise > 0 && <Row label="Gift wrapping" value={inr2(quote.giftWrapPaise)} />}
        {quote?.discountPaise > 0 && <Row label="Discount" value={`-${inr2(quote.discountPaise)}`} />}
        <Row
          label="Free shipping"
          value={quote?.shippingPaise > 0 ? inr2(quote.shippingPaise) : 'FREE'}
          strong={!(quote?.shippingPaise > 0)}
        />
      </div>
      <div className="wc-block-components-totals-footer-item">
        <div className="wc-block-components-totals-item">
          <span className="wc-block-components-totals-item__label">{totalLabel}</span>
          <span className="wc-block-components-totals-item__value">{money(quote?.totalPaise)}</span>
        </div>
        <p className="wc-block-components-totals-footer-item-tax">{taxLine(quote?.tax)}</p>
      </div>
      <p className="bkco-err" role="alert">{error}</p>
    </div>
  );
}
