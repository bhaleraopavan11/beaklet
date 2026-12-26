// A product added in the admin has no hand-written story, map or writing pad yet. This builds the
// little the top of the page needs from the product itself, so it still gets a page.
export function plainEdition(product) {
  const photos = [product.images?.pdp, product.images?.map].filter(Boolean);
  return {
    pageInk: product.ink,
    eyebrow: product.category || product.city,
    echo: String(product.city || '').toUpperCase(),
    stageImage: '',
    alt: product.name,
    gallery: (photos.length ? photos : [product.images?.main]).map((src) => ({ full: src, zoom: src, thumb: src })),
  };
}
