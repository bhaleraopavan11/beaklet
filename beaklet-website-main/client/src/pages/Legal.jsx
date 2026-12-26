import BackLink from '../components/layout/BackLink.jsx';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useReveals } from '../hooks/useReveals.js';
import { prefersReducedMotion } from '../lib/format.js';
import legal from '../content/legal.jsx';
import '../styles/pages/legal.css';

/**
 * One component for the four policy pages.
 * @param {{ page: 'shipping-policy' | 'refund-and-returns' | 'terms-and-conditions' | 'privacy-policy' }} props
 */
export default function Legal({ page }) {
  const ref = useRef(null);
  const { hash } = useLocation();
  const entry = legal[page];
  usePageTitle(entry ? entry.title : '');
  useReveals(ref, [page]);

  // Links such as /refund-and-returns/#refund-form should land on their section.
  useEffect(() => {
    if (!hash || !ref.current) return undefined;
    const id = decodeURIComponent(hash.slice(1));
    const t = setTimeout(() => {
      const el = ref.current && ref.current.querySelector(`[id="${id}"]`);
      if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }, 60);
    return () => clearTimeout(t);
  }, [hash, page]);

  if (!entry) return null;
  return (
    <main ref={ref} className="bkc" style={{ '--bk-page-ink': '#2C45C4' }}>
      <BackLink />
      {entry.body}
    </main>
  );
}
