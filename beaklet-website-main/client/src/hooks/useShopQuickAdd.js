import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShop } from '../context/ShopContext.jsx';

/**
 * The "Add to cart" bar on a card (and the button on a wishlist item):
 * one tap adds the pen with the Extra fine nib, quantity 1, and the cart drawer opens.
 * The label goes "Adding…" -> "Added" -> back, like the old site.
 */
export function useShopQuickAdd() {
  const { addToCart } = useShop();
  const navigate = useNavigate();
  const [state, setState] = useState({}); // slug -> 'adding' | 'added'
  const busy = useRef(new Set());
  const timers = useRef(new Set());

  useEffect(() => {
    const t = timers.current;
    const b = busy.current;
    return () => {
      t.forEach(clearTimeout);
      t.clear();
      b.clear();
    };
  }, []);

  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  const quickAdd = useCallback(
    (pen) => {
      if (!pen || busy.current.has(pen.slug)) return;
      // A pen that is not in stock is not added; its page takes the customer from there.
      if (!pen.inStock) {
        navigate(`/product/${pen.slug}/`);
        return;
      }
      busy.current.add(pen.slug);
      setState((s) => ({ ...s, [pen.slug]: 'adding' }));
      addToCart({ slug: pen.slug, nib: 'EF', quantity: 1 });
      later(() => {
        setState((s) => ({ ...s, [pen.slug]: 'added' }));
        later(() => {
          busy.current.delete(pen.slug);
          setState((s) => {
            const next = { ...s };
            delete next[pen.slug];
            return next;
          });
        }, 1800);
      }, 250);
    },
    [addToCart, navigate, later]
  );

  const labelFor = useCallback(
    (slug, base = 'Add to cart') => (state[slug] === 'adding' ? 'Adding\u2026' : state[slug] === 'added' ? 'Added' : base),
    [state]
  );

  return { quickAdd, labelFor };
}
