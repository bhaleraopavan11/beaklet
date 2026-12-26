// The "structured data" Google reads to show price, stock and stars under a search result.
import { SITE_NAME } from './pages.js';

export function organization(siteUrl, store = {}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: store.storeName || SITE_NAME,
    url: `${siteUrl}/`,
    logo: `${siteUrl}/media/brand/favicon-180.png`,
    ...(store.storeEmail ? { email: store.storeEmail } : {}),
    ...(store.phone ? { telephone: store.phone } : {}),
  };
}

export function availability(product) {
  const soldOut = product.inStock === false || (product.trackStock && !(product.stock > 0));
  if (product.comingSoon || soldOut) return 'OutOfStock';
  return product.preOrder?.enabled ? 'PreOrder' : 'InStock';
}

/** `rating` is { count, average, latest[] } from approved reviews only. */
export function productSchema({ product, url, images, description, rating }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description,
    sku: product.sku,
    image: images,
    brand: { '@type': 'Brand', name: SITE_NAME },
  };
  // The gift box has no price of its own (it costs what its pens cost), so it makes no offer.
  if (product.pricePaise > 0) {
    data.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: product.currency || 'INR',
      price: (product.pricePaise / 100).toFixed(2),
      availability: `https://schema.org/${availability(product)}`,
      itemCondition: 'https://schema.org/NewCondition',
    };
  }
  // Google rejects an empty rating, so both appear only once there is a real review.
  if (rating?.count > 0) {
    data.aggregateRating = { '@type': 'AggregateRating', ratingValue: rating.average, reviewCount: rating.count };
    data.review = rating.latest.map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.name },
      datePublished: new Date(r.createdAt).toISOString().slice(0, 10),
      reviewBody: r.text,
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
    }));
  }
  return data;
}
