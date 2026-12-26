import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AddressFields from '../components/checkout/AddressFields.jsx';
import CartNotice from '../components/checkout/CartNotice.jsx';
import EmptyCart from '../components/checkout/EmptyCart.jsx';
import LoadFailed from '../components/checkout/LoadFailed.jsx';
import { Checkbox, TextInput } from '../components/checkout/Inputs.jsx';
import OrderSummary from '../components/checkout/OrderSummary.jsx';
import PaymentOptions from '../components/checkout/PaymentOptions.jsx';
import { Chevron } from '../components/checkout/icons.jsx';
import { cleanAddress } from '../components/checkout/address.js';
import { placeOrder } from '../components/checkout/payOrder.js';
import { useCartCapture } from '../components/checkout/useCartCapture.js';
import { firstError, fromServer, useCheckoutForm } from '../components/checkout/useCheckoutForm.js';
import { useQuote } from '../components/checkout/useQuote.js';
import { useShopConfig } from '../components/checkout/useShopConfig.js';
import { useShop } from '../context/ShopContext.jsx';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { useMediaQuery } from '../components/checkout/useMediaQuery.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { item, track } from '../lib/analytics.js';
import { inr2 } from '../lib/format.js';
import '../styles/pages/checkout.css';

export default function Checkout() {
  usePageTitle('Checkout');
  useBodyClass('woocommerce-checkout woocommerce-page');
  const navigate = useNavigate();
  const { cart, cartLines, loading, loadError, clearCart, couponCode, setCouponCode } = useShop();
  const { user, values, set, setAddress, errors, setErrors, check, noThanks, setNoThanks } = useCheckoutForm();
  const { quote, loading: quoting, error: quoteError, items } = useQuote(cart, {
    couponCode,
    email: values.email,
    state: values.shipping.state,
  });
  const config = useShopConfig();
  const phone = useMediaQuery('(max-width: 782px)');
  const form = useRef(null);
  const busy = useRef(false); // a ref, so two quick clicks cannot both get through before React redraws
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(false);

  useCartCapture(values.email, items, couponCode, noThanks);

  // fall back to cash on delivery when online payment is not set up
  useEffect(() => {
    if (config && !config.razorpayReady && values.payment === 'razorpay') set('payment', 'cod');
  }, [config, values.payment]); // eslint-disable-line react-hooks/exhaustive-deps

  const sale = () => ({ currency: 'INR', items: cartLines.map((l) => item(l.product, l.quantity)) });
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current || !quote || !cartLines.length) return;
    begun.current = true; // once per visit, however often the cart changes
    track('begin_checkout', { ...sale(), value: quote.totalPaise / 100 });
  }, [quote, cartLines]); // eslint-disable-line react-hooks/exhaustive-deps

  const showErrors = (found) => {
    setErrors(found);
    const key = firstError(found);
    // after the redraw, so the error text is already there for screen readers
    if (key) requestAnimationFrame(() => form.current?.elements.namedItem(key)?.focus());
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy.current || !config || quoting) return;
    setFormError('');
    const found = check();
    if (Object.keys(found).length) {
      showErrors(found);
      return;
    }
    setErrors({});
    busy.current = true;
    setSending(true);
    try {
      const result = await placeOrder({
        items,
        customer: { email: values.email.trim() },
        shipping: cleanAddress(values.shipping),
        ...(values.sameBilling ? {} : { billing: cleanAddress(values.billing) }),
        note: values.noteOpen ? values.note.trim() : '',
        ...(couponCode ? { couponCode } : {}), // refused by the server rather than silently dropped
        paymentMethod: values.payment,
        ...(!user && values.createAccount ? { createAccount: true } : {}),
      });
      if (!result.done) {
        setFormError(result.message);
      } else {
        track('purchase', { ...sale(), transaction_id: result.number, value: (result.totalPaise ?? quote?.totalPaise ?? 0) / 100 }); // what the order really cost
        navigate(`/order-placed/${encodeURIComponent(result.number)}`, { state: { confirming: result.confirming } });
        clearCart();
        setCouponCode('');
        return;
      }
    } catch (err) {
      const fields = fromServer(err.fields);
      if (Object.keys(fields).length) showErrors(fields);
      const message = err.message || 'Something went wrong. Please try again.';
      setFormError(err.fields?.couponCode ? `${message} Remove the coupon in the order summary to order without it.` : message);
    }
    busy.current = false;
    setSending(false);
  };

  const empty = !cartLines.length;
  const summary = <OrderSummary quote={quote} loading={quoting} error={quoteError} />;

  return (
    <main className="bkco" data-clarity-mask="true">
      <Link className="bk-backcart" to="/cart/">&larr; Back to cart</Link>
      <h1 className="screen-reader-text">Checkout</h1>
      <CartNotice />
      {empty ? (
        loading ? <p role="status">Loading your cart…</p> : loadError && cart.length ? <LoadFailed /> : <EmptyCart />
      ) : (
        <div className="wp-block-woocommerce-checkout wc-block-checkout">
          {phone && (
            <div className="bkco-fold">
              <button type="button" aria-expanded={summaryOpen} onClick={() => setSummaryOpen((o) => !o)}>
                <span className="wc-block-components-title">Order summary</span>
                <span>{quote ? inr2(quote.totalPaise) : ''} <Chevron up={summaryOpen} /></span>
              </button>
              {summaryOpen && summary}
            </div>
          )}
          <form className="bkco-form" ref={form} onSubmit={onSubmit} noValidate aria-label="Checkout">
            <section className="bkco-step">
              <div className="bkco-step__head">
                <h2 className="wc-block-components-title">Contact details</h2>
                {!user && <Link to="/my-account/?redirect_to=/checkout/">Log in</Link>}
              </div>
              <TextInput name="email" type="email" label="Email address" autoComplete="email" value={values.email} error={errors.email} onChange={(v) => set('email', v)} />
              <p className="bkco-consent">
                {noThanks ? (
                  'You won’t receive reminder emails from us.'
                ) : (
                  <>
                    Your email &amp; cart are saved so we can send email reminders about this order.{' '}
                    <button type="button" onClick={() => setNoThanks(true)}>No Thanks</button>
                  </>
                )}
              </p>
              <p className="bkco-guest">{user ? `You are signed in as ${user.email}.` : 'You are currently checking out as a guest.'}</p>
              {!user && (
                <Checkbox checked={values.createAccount} onChange={(v) => set('createAccount', v)}>Create an account with Beaklet</Checkbox>
              )}
              {!user && values.createAccount && <p className="bkco-guest">We will email you a link to set your password.</p>}
            </section>

            <section className="bkco-step">
              <h2 className="wc-block-components-title">Delivery address</h2>
              <AddressFields prefix="shipping" value={values.shipping} errors={errors} onChange={setAddress('shipping')} />
              <Checkbox checked={values.sameBilling} onChange={(v) => set('sameBilling', v)}>Use same address for billing</Checkbox>
            </section>

            {!values.sameBilling && (
              <section className="bkco-step">
                <h2 className="wc-block-components-title">Billing address</h2>
                <AddressFields prefix="billing" value={values.billing} errors={errors} onChange={setAddress('billing')} />
              </section>
            )}

            <section className="bkco-step">
              <h2 className="wc-block-components-title">Delivery method</h2>
              <div className="bkco-options">
                <div className="bkco-option is-on">
                  <label>
                    <input type="radio" checked readOnly />
                    <span>Free shipping</span>
                    <em>FREE</em>
                  </label>
                </div>
              </div>
            </section>

            <section className="bkco-step">
              <h2 className="wc-block-components-title">Payment</h2>
              <PaymentOptions config={config} value={values.payment} onChange={(v) => set('payment', v)} />
            </section>

            <div className="bkco-note">
              <Checkbox checked={values.noteOpen} onChange={(v) => set('noteOpen', v)}>Add a note to your order</Checkbox>
              {values.noteOpen && (
                <textarea
                  name="note"
                  rows={3}
                  maxLength={500}
                  aria-label="Order note"
                  placeholder="Notes about your order, e.g. special notes for delivery."
                  value={values.note}
                  onChange={(e) => set('note', e.target.value)}
                />
              )}
            </div>

            <p className="bkco-terms">
              By proceeding with your purchase you agree to our <Link to="/terms-and-conditions/">Terms and Conditions</Link> and{' '}
              <Link className="bkco-terms__plain" to="/privacy-policy/">Privacy Policy</Link>
            </p>

            {phone && summary}

            <p className="bkco-formerr" role="alert">{formError}</p>
            <button type="submit" className="wc-block-components-checkout-place-order-button" disabled={sending || !config || quoting}>
              {sending ? 'Please wait…' : 'Place Order'}
            </button>
          </form>
          {!phone && <aside className="bkco-side" aria-label="Order summary">{summary}</aside>}
        </div>
      )}
    </main>
  );
}
