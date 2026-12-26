import { Fragment } from 'react';
import { useShop } from '../../context/ShopContext.jsx';
import { inr2 } from '../../lib/format.js';
import { BOX_MIN, groupLines } from '../../lib/giftBox.js';
import BoxHeading from './BoxHeading.jsx';
import CouponPanel from './CouponPanel.jsx';
import QtyStepper, { excerpt, lineDetails } from './QtyStepper.jsx';
import Totals from './Totals.jsx';

/** The box beside the checkout form (under it on phones): the items, the coupon and the totals. */
export default function OrderSummary({ quote, loading, error }) {
  const { cartLines, setQuantity, removeItem, couponCode, setCouponCode } = useShop();
  return (
    <div className="bkco-summary">
      <h2 className="wc-block-components-title">Order summary</h2>
      <ul className="bkco-summary__items">
        {groupLines(cartLines).map(({ box, lines }) => (
          <Fragment key={lines[0].key}>
            {box > 0 && <li className="bkco-summary__box"><BoxHeading box={box} lines={lines} /></li>}
            {lines.map((line) => (
              <li className="wc-block-components-order-summary-item" key={line.key}>
                <span className="bkco-summary__img">
                  <img src={line.product.images.pdp} alt="" width="48" height="48" />
                  <b aria-hidden="true">{line.quantity}</b>
                </span>
                <span className="bkco-summary__text">
                  <span className="wc-block-components-product-name">{line.product.name}</span>
                  <span className="wc-block-components-product-price">{inr2(line.unitPaise)}</span>
                  <span className="wc-block-components-product-metadata__description">{excerpt(line.product, 14)}</span>
                  {lineDetails(line) && <span className="bkco-summary__meta">{lineDetails(line)}</span>}
                  <span className="bk-coctl">
                    <QtyStepper line={line} onChange={setQuantity} />
                    {(!box || lines.length > BOX_MIN) && (
                      <button type="button" className="bk-coctl__rm" aria-label={`Remove ${line.product.name}`} onClick={() => removeItem(line.key)}>Remove</button>
                    )}
                  </span>
                </span>
                <span className="bkco-summary__price">{inr2(line.linePaise)}</span>
              </li>
            ))}
          </Fragment>
        ))}
      </ul>
      <CouponPanel code={couponCode} quote={quote} loading={loading} onApply={setCouponCode} />
      <Totals quote={quote} loading={loading} error={error} />
    </div>
  );
}
