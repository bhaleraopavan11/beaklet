// Google Analytics, Microsoft Clarity and the Meta Pixel. Nothing is loaded unless /api/config
// gives an id for it (GA_ID, CLARITY_ID, META_PIXEL_ID on the server).
//
// track(name, data) takes Google's event names and shape, for example
//   track('purchase', { transaction_id, value: 3753, currency: 'INR', items: [{ item_id, item_name, price, quantity }] })
// Prices here are in rupees. Events sent before the tools have loaded wait in a queue.

const META_EVENTS = {
  page_view: 'PageView',
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  purchase: 'Purchase',
};
// Addresses that carry a private key or an account: the tools read the address bar, so never start them there.
// If they were already running, these screens carry data-clarity-mask so that Clarity records no names or addresses.
const PRIVATE = /^\/(my-account|cart\/restore|order-placed|admin)(\/|$)/;

let ids = null;
let started = false;
let asked = false;
const queue = [];

function script(src) {
  const el = document.createElement('script');
  el.async = true;
  el.src = src;
  document.head.appendChild(el);
}

function loadTools({ gaId, clarityId, metaPixelId }) {
  if (gaId) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); }; // gtag needs `arguments` itself
    window.gtag('js', new Date());
    window.gtag('config', gaId, { send_page_view: false });
    script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`);
  }
  if (clarityId) {
    window.clarity = window.clarity || function clarity() { (window.clarity.q = window.clarity.q || []).push(arguments); };
    script(`https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`);
  }
  if (metaPixelId) {
    const fbq = function fbq() { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
    Object.assign(fbq, { queue: [], push: fbq, loaded: true, version: '2.0', disablePushState: true }); // we send page views ourselves
    window.fbq = fbq;
    window._fbq = fbq;
    fbq('set', 'autoConfig', false, metaPixelId);
    fbq('init', metaPixelId);
    script('https://connect.facebook.net/en_US/fbevents.js');
  }
}

function send(name, data) {
  if (window.gtag && ids.gaId) window.gtag('event', name, data);
  if (window.fbq && ids.metaPixelId && META_EVENTS[name]) {
    const meta = name === 'page_view' ? {} : {
      value: data.value,
      currency: data.currency,
      content_type: 'product',
      content_ids: (data.items || []).map((i) => i.item_id),
    };
    window.fbq('track', META_EVENTS[name], meta);
  }
  if (window.clarity && ids.clarityId && name !== 'page_view') window.clarity('event', name);
}

function flush() {
  if (!ids) return;
  if (!started) {
    if (PRIVATE.test(window.location.pathname) || /[?&](token|key)=/.test(window.location.search)) return;
    started = true;
    loadTools(ids);
  }
  queue.splice(0).forEach(([name, data]) => send(name, data));
}

function askForIds() {
  if (asked) return;
  asked = true;
  fetch('/api/config')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((config) => {
      const a = config.analytics || {};
      if (a.gaId || a.clarityId || a.metaPixelId) {
        ids = a;
        flush();
      } else queue.length = 0; // no analytics on this install
    });
}

export function track(name, data = {}) {
  askForIds();
  if (queue.length < 50) queue.push([name, data]);
  flush();
}

/** One product line in the shape Google and Meta expect. */
export const item = (product, quantity = 1) => ({
  item_id: product.sku || product.slug,
  item_name: product.name,
  price: product.pricePaise / 100,
  quantity,
});
