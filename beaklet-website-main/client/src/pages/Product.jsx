import { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { item, track } from '../lib/analytics.js';
import { useShop } from '../context/ShopContext.jsx';
import { EDITIONS } from '../content/editions.js';
import { plainEdition } from '../content/plainEdition.js';
import Reviews from '../components/reviews/Reviews.jsx';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useReveals } from '../hooks/useReveals.js';
import { prefersReducedMotion } from '../lib/format.js';
import ExploreCarousel from '../components/shop/ExploreCarousel.jsx';
import Craft from '../components/product/Craft.jsx';
import Culture from '../components/product/Culture.jsx';
import Faq from '../components/product/Faq.jsx';
import LoadFailed from '../components/checkout/LoadFailed.jsx';
import BackLink from '../components/layout/BackLink.jsx';
import Hero from '../components/product/Hero.jsx';
import InkBand from '../components/product/InkBand.jsx';
import NotFound from './NotFound.jsx';

function ProductPage({ product, edition }) {
  const main = useRef(null);
  const reduced = prefersReducedMotion();
  usePageTitle(product.name);
  useReveals(main, [product.slug]);
  useEffect(() => {
    track('view_item', { currency: 'INR', value: product.pricePaise / 100, items: [item(product)] });
  }, [product.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main
      className="bkp"
      ref={main}
      style={{ '--bk-page-ink': edition.pageInk }}
      data-bk-glb={product.model3d}
    >
      <BackLink />
      <Hero product={product} edition={edition} reduced={reduced} mainRef={main} />
      {edition.ink && <InkBand ink={edition.ink} />}
      <section className="bkp-explore">
        <h2>Something else might catch your eye.</h2>
        <p className="bkp-explore__sub">Explore another story from Beaklet.</p>
        <ExploreCarousel excludeSlug={product.slug} />
      </section>
      <Craft reduced={reduced} />
      {edition.culture && <Culture culture={edition.culture} reduced={reduced} />}
      {product.reviewsEnabled !== false && <Reviews slug={product.slug} />}
      <Faq />
    </main>
  );
}

export default function Product() {
  const { slug } = useParams();
  const { productBySlug, loading, loadError } = useShop();
  const product = productBySlug(slug);
  // The gift box has its own page; everything else gets this one, with or without a written story.
  const edition = product && product.type !== 'giftbox' ? EDITIONS[product.key] || plainEdition(product) : null;
  useBodyClass('single-product woocommerce-page', Boolean(edition) || (loading && !product));

  // While the catalogue loads, hold the page's height so nothing jumps.
  if (!product && loading) return <main className="bkp" style={{ minHeight: '100vh' }} aria-busy="true" />;
  if (!product && loadError) return <main className="bkco"><LoadFailed /></main>; // not a 404: we do not know yet
  if (!edition) return <NotFound />;
  // keyed on the slug so every piece of state starts fresh when you move from one pen to another
  return <ProductPage key={product.slug} product={product} edition={edition} />;
}
