import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MAX_QTY, useShop } from '../../context/ShopContext.jsx';
import { GIFT_WRAP_PAISE, inr } from '../../lib/format.js';
import NibHelp from './NibHelp.jsx';

const clampQty = (n) => Math.min(MAX_QTY, Math.max(1, Number.parseInt(n, 10) || 1));

/** Nib choice, gift wrap, quantity, Add to cart and Buy now. */
export default function BuyForm({ product }) {
  const { addToCart } = useShop();
  const navigate = useNavigate();
  const nibs = product.nibs || [];
  const [nib, setNib] = useState(nibs.some((n) => n.code === 'EF') ? 'EF' : (nibs[0] && nibs[0].code) || '');
  const [helpOpen, setHelpOpen] = useState(false);
  const [helped, setHelped] = useState('');
  const [gift, setGift] = useState(false);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState('1'); // text, so the field can be emptied while typing
  const [splashes, setSplashes] = useState([]);
  const timers = useRef([]);
  const splashId = useRef(0);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // What the buttons say depends on whether the pen can be bought now, later or not yet.
  const unavailable = product.comingSoon ? 'Coming soon' : product.inStock === false ? 'Sold out' : '';
  const preOrder = Boolean(product.preOrder?.enabled);
  const current = nibs.find((n) => n.code === nib);
  const item = () => ({ slug: product.slug, nib, quantity: clampQty(qty), giftWrap: gift, giftNote: note.trim() });

  const step = (d) => setQty(String(clampQty((Number.parseInt(qty, 10) || 1) + d)));

  const submit = (e) => {
    e.preventDefault();
    if (!unavailable) addToCart(item());
  };
  const buyNow = () => {
    addToCart(item(), { silent: true });
    navigate('/checkout/');
  };

  // little ink splash where the button was pressed
  const splash = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    splashId.current += 1;
    const id = splashId.current;
    setSplashes((l) => [...l, { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
    timers.current.push(setTimeout(() => setSplashes((l) => l.filter((s) => s.id !== id)), 700));
  };

  return (
    <form className="bkp-cart" onSubmit={submit}>
      <div className="bkp-nib">
        <span className="bkp-label bkp-nib__label" id="bkp-nib-l">
          Choose your nib: <em className="bkp-nib__cur">{current ? current.label : ''}</em>
        </span>
        <span className="bkp-nib__opts" role="radiogroup" aria-labelledby="bkp-nib-l">
          {nibs.map((n) => (
            <button
              type="button"
              key={n.code}
              className={nib === n.code ? 'on' : undefined}
              data-nib={n.code}
              role="radio"
              aria-checked={nib === n.code ? 'true' : 'false'}
              onClick={() => setNib(n.code)}
            >
              <span className="bkp-nib__ink" aria-hidden="true">Beaklet</span><b>{n.label}</b>
            </button>
          ))}
        </span>
      </div>

      <NibHelp
        nibs={nibs}
        open={helpOpen}
        onToggle={() => setHelpOpen((o) => !o)}
        helped={helped}
        onPick={(code) => { setNib(code); setHelped(code); }}
      />

      <div className="bkp-gift">
        <input type="checkbox" id="bk-gift-wrap" className="bkp-gift__cb" checked={gift} onChange={(e) => setGift(e.target.checked)} />
        <label htmlFor="bk-gift-wrap" className="bkp-gift__toggle">Make this a gift. Wrapping and card, {inr(GIFT_WRAP_PAISE)}.</label>
        <textarea
          id="bk-gift-note"
          className="bkp-gift__note"
          maxLength={200}
          placeholder="Add a note for the recipient (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="bkp-buyrow">
        <div className="bkp-qty">
          <button type="button" aria-label="Decrease" onClick={() => step(-1)}>&minus;</button>
          <input
            type="number"
            value={qty}
            min="1"
            max={MAX_QTY}
            aria-label="Quantity"
            onChange={(e) => setQty(e.target.value)}
            onBlur={() => setQty(String(clampQty(qty)))}
          />
          <button type="button" aria-label="Increase" onClick={() => step(1)}>+</button>
        </div>
        <button type="submit" className="bkp-atc" onClick={splash} disabled={Boolean(unavailable)}>
          {unavailable || (preOrder ? 'Pre-order now' : 'Add to cart')}
          {splashes.map((s) => <span key={s.id} className="bk-splash" style={{ left: s.x, top: s.y }} />)}
        </button>
      </div>
      {!unavailable && <button type="button" className="bkp-buynow" onClick={buyNow}>Buy now</button>}
    </form>
  );
}
