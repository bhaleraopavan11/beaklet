import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Search words, filter and page number live in the address bar, so Back returns to the same view. */
export function useListParams() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const status = params.get('status') || '';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const [typed, setTyped] = useState(q);

  const set = (changes) => {
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        // Any new search or filter starts again at page 1.
        if (!('page' in changes)) next.delete('page');
        Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        return next;
      },
      { replace: true }
    );
  };

  useEffect(() => setTyped(q), [q]);
  useEffect(() => {
    if (typed === q) return undefined;
    const t = setTimeout(() => set({ q: typed }), 300); // wait until typing pauses
    return () => clearTimeout(t);
  }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps

  return { q, status, page, typed, setTyped, set, key: params.toString() };
}
