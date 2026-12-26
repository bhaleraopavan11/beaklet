import { Fragment, useRef } from 'react';
import { useShop } from '../../context/ShopContext.jsx';
import { usePdpEntrance } from '../../hooks/usePdpEntrance.js';
import Accordions from './Accordions.jsx';
import BuyForm from './BuyForm.jsx';
import Gallery from './Gallery.jsx';
import ShareButton from './ShareButton.jsx';

/** The title split into words and letters so each letter can rise in on its own. */
function SplitTitle({ text }) {
  return text.split(' ').map((w, wi) => (
    <Fragment key={wi}>
      {wi > 0 && ' '}
      <span className="bkp-w">
        {w.split('').map((c, ci) => <span className="bkp-c" key={ci}>{c}</span>)}
      </span>
    </Fragment>
  ));
}

/** Photo gallery on the left; name, price, buy form and folding details on the right. */
export default function Hero({ product, edition, reduced, mainRef }) {
  const { hasWish, toggleWish } = useShop();
  const priceRef = useRef(null);
  usePdpEntrance(mainRef, priceRef, product.pricePaise);
  const saved = hasWish(product.slug);

  return (
    <section className="bkp-hero">
      <Gallery edition={edition} product={product} reduced={reduced} />

      <div className="bkp-hero__buy">
        <div className="bkp-hero__meta">
          <span className="bkp-eyebrow">{edition.eyebrow}</span>
          <span className="bkp-hero__icons">
            <button
              type="button"
              className={`bkp-heart${saved ? ' on' : ''}`}
              aria-label="Save for later"
              aria-pressed={saved ? 'true' : 'false'}
              onClick={() => toggleWish(product.slug)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20.3s-7.6-4.6-7.6-9.6a4.3 4.3 0 0 1 7.6-2.7 4.3 4.3 0 0 1 7.6 2.7c0 5-7.6 9.6-7.6 9.6Z" />
              </svg>
            </button>
            <ShareButton slug={product.slug} />
          </span>
        </div>
        <h1 className="bkp-title" aria-label={product.name}>
          {reduced ? product.name : <span aria-hidden="true"><SplitTitle text={product.name} /></span>}
        </h1>
        <p className="bkp-sub">{product.shortDescription}</p>
        <p className="bkp-price" ref={priceRef} />

        <BuyForm product={product} />
        <Accordions product={product} />
      </div>
    </section>
  );
}
