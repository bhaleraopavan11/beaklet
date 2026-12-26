import { Link } from 'react-router-dom';
import { inr2 } from '../../lib/format.js';

/** One pen in the gift box builder: picture, name, price, nib and a plus/minus quantity. */
export default function GiftBoxRow({ pen, qty, nib, onQty, onNib, max, boxFull = false }) {
  const picked = qty > 0;
  const inputId = `gb-qty-${pen.slug}`;
  return (
    <div className={`woosb-product woosb-product-type-simple woosb-product-optional${picked ? ' bkgb-picked' : ''}`}>
      <div className="woosb-thumb">
        <Link to={`/product/${pen.slug}/`}>
          <div className="woosb-thumb-ori">
            <img src={pen.images.pdp} alt={`${pen.name} writing instrument`} width="300" height="300" loading="lazy" />
          </div>
        </Link>
      </div>
      <div className="woosb-title">
        <div className="woosb-name"><Link to={`/product/${pen.slug}/`}>{pen.name}</Link></div>
        <div className="woosb-price"><div className="woosb-price-ori">{inr2(pen.pricePaise)}</div></div>
        {/* shown once the pen is picked, so the untouched list looks as it did */}
        {picked && pen.nibs?.length > 1 && (
          <label className="bkgb-nib">
            <span>Nib</span>
            <select value={nib} onChange={(e) => onNib(e.target.value)} aria-label={`Nib for ${pen.name}`}>
              {pen.nibs.map((n) => <option key={n.code} value={n.code}>{n.label}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="woosb-quantity woosb-quantity-plus-minus">
        <div className="woosb-quantity-input">
          <button type="button" className="woosb-quantity-input-minus" aria-label={`One less ${pen.name}`} disabled={qty <= 0} onClick={() => onQty(qty - 1)}>-</button>
          <div className="quantity">
            <label className="screen-reader-text" htmlFor={inputId}>{pen.name} quantity</label>
            <input
              id={inputId}
              type="number"
              className="input-text woosb-qty woosb_qty qty text"
              value={qty}
              min="0"
              max={max}
              step="1"
              inputMode="numeric"
              autoComplete="off"
              onChange={(e) => onQty(Number.parseInt(e.target.value, 10) || 0)}
            />
          </div>
          <button type="button" className="woosb-quantity-input-plus" aria-label={`One more ${pen.name}`} disabled={boxFull || qty >= max} onClick={() => onQty(qty + 1)}>+</button>
        </div>
      </div>
    </div>
  );
}
