import { useCallback, useMemo, useState } from 'react';
import { availOf, collOf } from '../content/shop.js';

/**
 * Shop filters and sort, same rules as the old initShopFilters:
 * ticking nothing in a group means "all"; ticking several in a group means "any of these".
 */
export function useShopFilters(pens) {
  const [filters, setFilters] = useState({ avail: [], coll: [] });
  const [sort, setSort] = useState('featured');

  const matches = useCallback(
    (pen) => {
      const okA = !filters.avail.length || filters.avail.includes(availOf(pen));
      const okC = !filters.coll.length || filters.coll.includes(collOf(pen));
      return okA && okC;
    },
    [filters]
  );

  // Cards are always all there; sorting only changes their order, filtering only hides them.
  const sorted = useMemo(() => {
    if (sort === 'az') return pens.slice().sort((a, b) => (a.city || '').localeCompare(b.city || ''));
    if (sort === 'avail') return pens.slice().sort((a, b) => (availOf(a) === 'stock' ? 0 : 1) - (availOf(b) === 'stock' ? 0 : 1));
    return pens;
  }, [pens, sort]);

  const shown = useMemo(() => pens.filter(matches).length, [pens, matches]);
  const active = filters.avail.length + filters.coll.length;

  const setChecked = useCallback((field, value, checked) => {
    setFilters((f) => {
      const has = f[field].includes(value);
      if (checked && !has) return { ...f, [field]: [...f[field], value] };
      if (!checked && has) return { ...f, [field]: f[field].filter((v) => v !== value) };
      return f;
    });
  }, []);
  const clearAll = useCallback(() => setFilters({ avail: [], coll: [] }), []);

  return { filters, sort, setSort, sorted, matches, shown, active, setChecked, clearAll };
}
