// The Razorpay payment window. Their script is loaded only when someone actually pays online.

const SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading = null;

function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = SRC;
    tag.onload = () => resolve();
    tag.onerror = () => {
      tag.remove();
      loading = null; // let the next try load it again
      reject(new Error('The payment window could not load. Please check your connection and try again.'));
    };
    document.body.appendChild(tag);
  });
  return loading;
}

/**
 * Open the payment window.
 * Resolves with { status: 'paid', response } or { status: 'dismissed', reason }.
 * A failed attempt keeps the window open so the person can try another way to pay,
 * so we only remember why it failed and report it if they then close the window.
 */
export async function openRazorpay({ razorpay, orderNumber, prefill }) {
  await loadScript();
  return new Promise((resolve) => {
    let reason = '';
    const checkout = new window.Razorpay({
      key: razorpay.keyId,
      order_id: razorpay.orderId,
      amount: razorpay.amountPaise,
      currency: razorpay.currency,
      name: 'Beaklet',
      description: `Order ${orderNumber}`,
      prefill,
      theme: { color: '#2C45C4' },
      handler: (response) => resolve({ status: 'paid', response }),
      modal: { ondismiss: () => resolve({ status: 'dismissed', reason }) },
    });
    checkout.on('payment.failed', (e) => {
      reason = e?.error?.description || 'The payment did not go through.';
    });
    checkout.open();
  });
}
