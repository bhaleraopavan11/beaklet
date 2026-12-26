import { useShopPens } from '../hooks/useShopPens.js';
import BackLink from '../components/layout/BackLink.jsx';
import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useShop } from '../context/ShopContext.jsx';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useReveals } from '../hooks/useReveals.js';
import { useShopFilters } from '../hooks/useShopFilters.js';
import { useShopQuickAdd } from '../hooks/useShopQuickAdd.js';
import { useShopSketchIn } from '../hooks/useShopSketchIn.js';
import { SHOP_EMPTY, SHOP_INTRO, beakletsLine } from '../content/shop.js';
import { prefersReducedMotion } from '../lib/format.js';
import ProductCard from '../components/shop/ProductCard.jsx';
import SortMenu from '../components/shop/SortMenu.jsx';
import FilterPanel from '../components/shop/FilterPanel.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Shop() {
  useBodyClass('woocommerce-shop woocommerce-page');
  usePageTitle('Shop');

  const { loading, loadError, loadProducts } = useShop();
  const pens = useShopPens();
  const root = useRef(null);
  const grid = useRef(null);
  const filters = useShopFilters(pens);
  const { quickAdd, labelFor } = useShopQuickAdd();
  const [panelOpen, setPanelOpen] = useState(false);
  const shownBefore = useRef(null); // which cards were showing last time, to fade in the ones that come back

  useBodyClass('bks-panel-open', panelOpen);
  useReveals(root, [pens.length]);
  useShopSketchIn(grid, [pens.length]);

  // Cards that were hidden and are shown again fade up; the page re-measures so the sketch-in reveals still fire.
  const visibleKey = pens.filter(filters.matches).map((p) => p.slug).join(',');
  useEffect(() => {
    const el = grid.current;
    if (!el || !pens.length) return undefined;
    const now = new Set(visibleKey ? visibleKey.split(',') : []);
    const before = shownBefore.current;
    shownBefore.current = now;
    let ctx = null;
    if (before && !prefersReducedMotion()) {
      const back = [...now].filter((s) => !before.has(s));
      ctx = gsap.context(() => {
        back.forEach((slug) => {
          const card = el.querySelector(`[data-slug="${slug}"]`);
          if (card) gsap.fromTo(card, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
        });
      }, el);
    }
    ScrollTrigger.refresh();
    return () => {
      if (ctx) ctx.revert();
    };
  }, [visibleKey, pens.length]);

  const ready = !loading && pens.length > 0;

  return (
    <div className="elementor elementor-289 elementor-location-archive product" ref={root}>
      <main className="elementor-element elementor-element-bks0001 bks e-con-full e-flex e-con e-parent">
        <BackLink />
        <div className="elementor-element elementor-element-3343134 elementor-widget elementor-widget-bk-shop-intro">
          <div className="elementor-widget-container">
            <div className="bks-intro"><h1>{SHOP_INTRO.title}</h1><p>{SHOP_INTRO.text}</p></div>
          </div>
        </div>
        <div className="elementor-element elementor-element-e72c893 elementor-widget elementor-widget-bk-shop-toolbar">
          <div className="elementor-widget-container">
            <div className="bks-toolbar">
              <button className="bks-filterbtn" type="button" aria-label="Open filters" onClick={() => setPanelOpen(true)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 5h18M6 12h12M10 19h4" /></svg>
                <span>Filter</span><i className="bks-filterbtn__n" hidden={filters.active === 0}>{filters.active}</i>
              </button>
              <p className="bks-fcount" aria-live="polite">{ready ? beakletsLine(filters.shown) : ''}</p>
              <SortMenu value={filters.sort} onChange={filters.setSort} />
            </div>
          </div>
        </div>
        <div className="elementor-element elementor-element-c74c797 elementor-widget elementor-widget-bk-shop-filters">
          <div className="elementor-widget-container">
            <FilterPanel
              open={panelOpen}
              onClose={() => setPanelOpen(false)}
              filters={filters.filters}
              onCheck={filters.setChecked}
              onClear={filters.clearAll}
              shown={filters.shown}
            />
          </div>
        </div>
        <div className="elementor-element elementor-element-cddcc58 elementor-widget elementor-widget-bk-shop-grid">
          <div className="elementor-widget-container">
            <section className="bks-catalog">
              <div className="bks-grid" ref={grid}>
                {filters.sorted.map((pen) => (
                  <ProductCard
                    key={pen.slug}
                    pen={pen}
                    hidden={!filters.matches(pen)}
                    barLabel={labelFor(pen.slug)}
                    onQuickAdd={quickAdd}
                  />
                ))}
              </div>
              {loadError && !pens.length && (
                <p className="bks-empty">
                  {loadError} <button className="bks-empty__clear" type="button" onClick={loadProducts}>Try again</button>
                </p>
              )}
              <p className="bks-empty" hidden={!ready || filters.shown > 0}>
                {SHOP_EMPTY} <button className="bks-empty__clear" type="button" onClick={filters.clearAll}>Clear filters</button>
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
