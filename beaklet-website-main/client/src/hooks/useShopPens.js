import { useMemo } from 'react';
import { useShop } from '../context/ShopContext.jsx';

/** The pens the shop shows off. "Coming soon" ones have a page but stay out of the grid and search. */
export function useShopPens() {
  const { pens } = useShop();
  return useMemo(() => pens.filter((p) => !p.comingSoon), [pens]);
}
