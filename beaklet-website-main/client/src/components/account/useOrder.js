import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

/** Loads one order. `token` is the guest's secret; signed-in owners do not need it. */
export function useOrder(number, token) {
  const [state, setState] = useState({ order: null, error: '' });
  useEffect(() => {
    let stale = false;
    setState({ order: null, error: '' });
    api
      .order(number, token)
      .then((r) => !stale && setState({ order: r.order || r, error: '' }))
      .catch((e) => !stale && setState({ order: null, error: e.message }));
    return () => {
      stale = true;
    };
  }, [number, token]);
  return state;
}
