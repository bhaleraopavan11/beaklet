import { MAX_QTY } from '../../context/ShopContext.jsx';

/** Minus, number, plus. Locked for a pen inside a gift box: a box holds one of each. */
export default function QtyStepper({ line, onChange, className = 'bkmc__qty' }) {
  return (
    <span className={className} role="group" aria-label={`Quantity of ${line.product.name}`}>
      <button type="button" aria-label="One less" disabled={line.inGiftBox || line.quantity <= 1} onClick={() => onChange(line.key, line.quantity - 1)}>&minus;</button>
      <output aria-live="polite">{line.quantity}</output>
      <button type="button" aria-label="One more" disabled={line.inGiftBox || line.quantity >= MAX_QTY} onClick={() => onChange(line.key, line.quantity + 1)}>+</button>
    </span>
  );
}

/** The small grey words under a product name: nib, gift wrap, gift note. A box's note sits on the box heading. */
export const lineDetails = (line) =>
  [line.nibLabel && `${line.nibLabel} nib`, line.giftWrap && 'Gift wrapped', !line.inGiftBox && line.giftNote && `Note: ${line.giftNote}`]
    .filter(Boolean)
    .join(' · ');

/** The first words of the description, cut off with "..." as the old cart did. */
export function excerpt(product, words = 15) {
  const all = String(product.shortDescription || product.tagline || '').replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean);
  return all.slice(0, words).join(' ') + (all.length > words ? '…' : '');
}
