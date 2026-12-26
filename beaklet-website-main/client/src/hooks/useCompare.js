import { useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage.js';
import { MAX_COMPARE } from '../content/shop.js';

/**
 * The compare tray: up to three pens, remembered in the browser (same key as the old site).
 * toggle() returns true when the pen was added.
 */
export function useCompare(showToast) {
  const [list, setList] = useLocalStorage('bkCmp', []);

  const has = useCallback((slug) => list.includes(slug), [list]);

  const toggle = useCallback(
    (slug) => {
      if (list.includes(slug)) {
        setList(list.filter((s) => s !== slug));
        return false;
      }
      if (list.length >= MAX_COMPARE) {
        showToast('You can compare up to three Beaklets', { slug, kind: 'plain' });
        return false;
      }
      setList([...list, slug]);
      return true;
    },
    [list, setList, showToast]
  );

  const clear = useCallback(() => setList([]), [setList]);

  return { list, has, toggle, clear };
}
