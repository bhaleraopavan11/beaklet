// What the browser is allowed to load on our pages, and what must never be written to a log.

const GOOGLE = ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'];
const CLARITY = ['https://*.clarity.ms', 'https://c.bing.com'];
const META = ['https://connect.facebook.net', 'https://www.facebook.com'];
const RAZORPAY = ['https://checkout.razorpay.com', 'https://api.razorpay.com', 'https://*.razorpay.com'];

/**
 * Content-Security-Policy. If someone ever manages to slip a script into a page, the browser refuses to run it.
 * Adding a new outside service (chat bubble, another payment company)? Its address must be added here, or it
 * will silently not load: the browser's console says which rule blocked it.
 */
export const cspDirectives = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'", "'wasm-unsafe-eval'", ...GOOGLE, ...CLARITY, ...META, ...RAZORPAY], // wasm: the 3D viewer unpacks models with it
  styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], // React and the animations write inline styles
  fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
  imgSrc: ["'self'", 'data:', 'blob:', ...GOOGLE, ...CLARITY, ...META, ...RAZORPAY],
  mediaSrc: ["'self'", 'blob:'],
  connectSrc: ["'self'", 'blob:', 'data:', ...GOOGLE, ...CLARITY, ...META, ...RAZORPAY],
  frameSrc: RAZORPAY,
  workerSrc: ["'self'", 'blob:'],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'", ...RAZORPAY],
  frameAncestors: ["'self'"],
};

/** Blank out the parts of a link that sign someone in, open their order or open their cart. */
export const hideSecrets = (text) =>
  String(text)
    .replace(/([?&](?:token|key|restore)=)[^&\s#]+/gi, '$1[hidden]')
    .replace(/(\/(?:restore|unsubscribe)\/)[^/?\s#]+/gi, '$1[hidden]');
