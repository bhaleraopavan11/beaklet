// Titles and descriptions of the fixed pages, copied from the <head> of the live WordPress pages
// (24 Dec 2026) so search results do not change when the domain moves here.

export const SITE_NAME = 'Beaklet';
export const DEFAULT_DESCRIPTION =
  'Beaklets are writing instruments inspired by cities, culture and the little things that give you something to say.';
export const DEFAULT_IMAGE = '/media/img/hornbill-brand-1130-768x461.png';

/** WordPress wrote page titles as "Page – Beaklet"; the home page is just "Beaklet". */
export const titleFor = (name) => (name ? `${name} – ${SITE_NAME}` : SITE_NAME);

const page = (name, description, extra = {}) => ({ name, description, ...extra });
// Private pages: never in search results, never in the sitemap.
const hidden = (name) => page(name, DEFAULT_DESCRIPTION, { noindex: true });

// Keys are the addresses, always with the trailing slash of the old site.
export const PAGES = {
  '/': page('', DEFAULT_DESCRIPTION, { sitemap: true }),
  '/shop/': page('Shop', 'A familiar colour. An unfamiliar place. A story that feels oddly close. Start with the one that caught your eye.', { sitemap: true }),
  '/product/gift-box/': page('Build Your Gift Box', 'Choose two to six Beaklets and build a gift box of your own.', { sitemap: true }),
  '/about/': page('About', 'We make writing instruments around the things that make people curious. A place. A colour. A detail that follows you home.', { sitemap: true }),
  '/contact/': page('Contact', 'A question about a Beaklet. Help with an order. Something that isn’t quite working. Tell us a little about it, and we’ll take it from there.', { sitemap: true }),
  '/faq/': page('FAQ', 'Choosing one. Filling one. Getting the ink flowing again. Here are a few useful things to know.', { sitemap: true }),
  '/shipping-policy/': page('Shipping Policy', 'Where Beaklet delivers, how long it takes and what it costs.', { sitemap: true }),
  '/refund-and-returns/': page('Refund & Returns', 'Something not quite right? How to ask for a return, what is eligible and what happens next.', { sitemap: true }),
  '/terms-and-conditions/': page('Terms and Conditions', 'The terms that apply when you use the Beaklet website and place an order with us.', { sitemap: true }),
  '/privacy-policy/': page('Privacy Policy', 'How Beaklet handles information when you browse, place an order, contact us or sign up for updates.', { sitemap: true }),
  '/wishlist/': page('Wishlist', DEFAULT_DESCRIPTION),
  '/cart/': hidden('Cart'),
  '/checkout/': hidden('Checkout'),
};

/** Whole sections that are private: the address itself and everything under it. */
export const PRIVATE_SECTIONS = [
  { prefix: '/admin/', ...hidden('Admin') },
  { prefix: '/cart/', ...hidden('Cart') },
  { prefix: '/checkout/', ...hidden('Checkout') },
  { prefix: '/my-account/', ...hidden('My account') },
  { prefix: '/order-placed/', ...hidden('Order placed') },
];

export const NOT_FOUND = hidden('Page not found');
