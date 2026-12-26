import { useShopPens } from '../../hooks/useShopPens.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import { useShop } from '../../context/ShopContext.jsx';
import { useDialog } from '../../hooks/useDialog.js';
import { inr, prefersReducedMotion } from '../../lib/format.js';

/** Full-screen search over the catalogue (by edition name or city). */
export default function SearchOverlay() {
  const { searchOpen, closeSearch } = useShop();
  const pens = useShopPens();
  const [query, setQuery] = useState('');
  const panel = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => closeSearch(), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.body.classList.toggle('bk-search-open', searchOpen);
    if (!searchOpen) return undefined;
    if (!prefersReducedMotion()) {
      gsap.fromTo(panel.current, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power3.out' });
    }
    return () => document.body.classList.remove('bk-search-open');
  }, [searchOpen]);
  useDialog(panel, searchOpen, closeSearch, 'input');

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pens.filter((p) => !q || p.name.toLowerCase().includes(q) || p.city.toLowerCase().includes(q));
  }, [pens, query]);

  return (
    <div className="bk-search-ov" inert={searchOpen ? undefined : ''} onClick={(e) => e.target === e.currentTarget && closeSearch()}>
      <div className="bk-search-ov__panel" ref={panel} role="dialog" aria-modal="true" aria-label="Search">
        <div className="bk-search-ov__bar">
          <input
            type="search"
            placeholder="Search Beaklets and editions"
            aria-label="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="bk-search-ov__close" aria-label="Close" onClick={closeSearch}>&times;</button>
        </div>
        <div className="bk-search-ov__hits">
          {hits.length ? (
            hits.map((p) => (
              <Link className="bk-search-hit" to={`/product/${p.slug}/`} key={p.slug}>
                <i style={{ background: p.ink }} />
                <span>{p.name}</span>
                <em>{inr(p.pricePaise)}</em>
              </Link>
            ))
          ) : (
            <p className="bk-search-none">Nothing here by that name. Try a city or an edition.</p>
          )}
        </div>
      </div>
    </div>
  );
}
