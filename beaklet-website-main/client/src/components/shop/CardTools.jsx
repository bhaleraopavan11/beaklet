import { useShopPens } from '../../hooks/useShopPens.js';
import { createContext, useContext, useMemo, useState } from 'react';
import { useShop } from '../../context/ShopContext.jsx';
import { useCompare } from '../../hooks/useCompare.js';
import CompareTray from './CompareTray.jsx';
import QuickView from './QuickView.jsx';

/**
 * Quick view and compare work on every page that shows pen cards, so their state lives here
 * (wrapped around the whole shop in Layout) and there is only one window and one tray.
 */
const CardToolsContext = createContext(null);

export function CardToolsProvider({ children }) {
  const { showToast } = useShop();
  const pens = useShopPens();
  const list = useCompare(showToast);
  const [quickSlug, setQuickSlug] = useState(null);

  const quickPen = pens.find((p) => p.slug === quickSlug) || null;
  const items = useMemo(() => list.list.map((s) => pens.find((p) => p.slug === s)).filter(Boolean), [list.list, pens]);

  const value = {
    openQuickView: setQuickSlug,
    isComparing: list.has,
    toggleCompare: (slug) => {
      if (list.toggle(slug)) showToast('Added to compare', { slug, kind: 'plain' });
    },
  };

  return (
    <CardToolsContext.Provider value={value}>
      {children}
      {quickPen && <QuickView pen={quickPen} onClose={() => setQuickSlug(null)} />}
      <CompareTray items={items} onRemove={list.toggle} onClear={list.clear} />
    </CardToolsContext.Provider>
  );
}

export const useCardTools = () => useContext(CardToolsContext);
