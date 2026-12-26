import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import BackLink from '../components/layout/BackLink.jsx';
import CouponPanel from '../components/checkout/CouponPanel.jsx';
import BoxHeading from '../components/checkout/BoxHeading.jsx';
import CartNotice from '../components/checkout/CartNotice.jsx';
import EmptyCart from '../components/checkout/EmptyCart.jsx';
import LoadFailed from '../components/checkout/LoadFailed.jsx';
import QtyStepper, { excerpt, lineDetails } from '../components/checkout/QtyStepper.jsx';
import Totals from '../components/checkout/Totals.jsx';
import { Trash } from '../components/checkout/icons.jsx';
import { useQuote } from '../components/checkout/useQuote.js';
import { useShop } from '../context/ShopContext.jsx';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { inr2 } from '../lib/format.js';
import { BOX_MIN, groupLines } from '../lib/giftBox.js';
import '../styles/pages/cart.css';

/** The full cart page (the drawer is the quick version). */
export default function Cart() {
  usePageTitle('Cart');
  useBodyClass('woocommerce-cart woocommerce-page');
  const { cart, cartLines, loading, loadError, setQuantity, removeItem, couponCode, setCouponCode } = useShop();
  // Delivery is to Maharashtra until an address says otherwise, which is what the checkout starts with too.
  const { quote, loading: quoting, error } = useQuote(cart, { couponCode, state: 'Maharashtra' });

  return (
    <main className="bkcart">
      <BackLink />
      <h1 className="screen-reader-text">Cart</h1>
      <div className="wp-block-woocommerce-cart">
        <CartNotice />
        {loading && !cartLines.length ? (
          <p role="status">Loading your cart…</p>
        ) : loadError && cart.length && !cartLines.length ? (
          <LoadFailed />
        ) : !cartLines.length ? (
          <EmptyCart />
        ) : (
          <div className="bkcart__grid">
            <div>
              <table className="wc-block-cart-items">
                <caption className="screen-reader-text">Products in cart</caption>
                <thead>
                  <tr className="wc-block-cart-items__header">
                    <th scope="col"><span>Product</span></th>
                    <th scope="col"><span className="screen-reader-text">Details</span></th>
                    <th scope="col"><span>Total</span></th>
                  </tr>
                </thead>
                <tbody>
                  {groupLines(cartLines).map(({ box, lines }) => (
                    <Fragment key={lines[0].key}>
                      {box > 0 && (
                        <tr className="bkcart__box">
                          <td colSpan="3"><BoxHeading box={box} lines={lines} /></td>
                        </tr>
                      )}
                      {lines.map((line) => (
                        <tr className="wc-block-cart-items__row" key={line.key}>
                          <td className="wc-block-cart-item__image">
                            <Link to={`/product/${line.slug}/`} tabIndex={-1}><img src={line.product.images.pdp} alt="" width="96" height="96" /></Link>
                          </td>
                          <td className="wc-block-cart-item__product">
                            <Link className="wc-block-components-product-name" to={`/product/${line.slug}/`}>{line.product.name}</Link>
                            <div className="wc-block-cart-item__prices">{inr2(line.unitPaise)}</div>
                            <p className="wc-block-components-product-metadata__description">{excerpt(line.product)}</p>
                            {lineDetails(line) && <p className="wc-block-components-product-metadata__description">{lineDetails(line)}</p>}
                            <div className="bkcart__ctl">
                              <QtyStepper line={line} onChange={setQuantity} className="wc-block-components-quantity-selector" />
                              {/* the smallest box cannot lose a pen: the heading removes the whole box */}
                              {(!box || lines.length > BOX_MIN) && (
                                <button type="button" className="wc-block-cart-item__remove-link" aria-label={`Remove ${line.product.name}`} onClick={() => removeItem(line.key)}>
                                  <Trash />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="wc-block-cart-item__total">{inr2(line.linePaise)}</td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <aside className="wc-block-cart__sidebar" aria-label="Cart totals">
              <div className="wp-block-woocommerce-cart-order-summary-block">
                <h2 className="wc-block-cart__totals-title">Cart totals</h2>
                <CouponPanel code={couponCode} quote={quote} loading={quoting} onApply={setCouponCode} />
                <Totals quote={quote} loading={quoting} error={error} totalLabel="Estimated total" alwaysSubtotal={false} />
              </div>
              <Link className="wc-block-cart__submit-button" to="/checkout/">Proceed to Checkout</Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
