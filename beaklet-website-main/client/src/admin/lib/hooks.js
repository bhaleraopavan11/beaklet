import { useCallback, useEffect, useRef, useState } from 'react';

/** Load something from the server. `key` says when to load again. */
export function useLoad(load, key = '') {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [round, setRound] = useState(0);
  const loader = useRef(load);
  loader.current = load;

  useEffect(() => {
    let current = true; // a slow old answer must not overwrite a newer one
    setState((s) => ({ ...s, error: null, loading: true }));
    loader.current().then(
      (data) => current && setState({ data, error: null, loading: false }),
      (error) => current && setState({ data: null, error, loading: false })
    );
    return () => {
      current = false;
    };
  }, [key, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  const setData = useCallback((data) => setState({ data, error: null, loading: false }), []);
  return { ...state, reload, setData };
}

/**
 * Stop unsaved typing from being lost: closing the tab, clicking a link and the Back button all ask first.
 * (React Router's own blocker needs a different router than the shop uses.)
 */
export function useUnsaved(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const question = 'You have changes that are not saved. Leave without saving?';
    const beforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const click = (e) => {
      const link = e.target.closest?.('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download') || e.ctrlKey || e.metaKey) return;
      if (!window.confirm(question)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    // Back button: keep one spare history entry for this page, so the first Back lands here and can be asked about.
    const here = window.location.href;
    if (!window.history.state?.bkaGuard) window.history.pushState({ ...window.history.state, bkaGuard: true }, '', here);
    const popState = () => {
      if (window.location.href !== here) return;
      if (window.confirm(question)) {
        window.removeEventListener('popstate', popState);
        window.history.back();
      } else {
        window.history.pushState({ ...window.history.state, bkaGuard: true }, '', here);
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('popstate', popState);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('popstate', popState);
      document.removeEventListener('click', click, true);
    };
  }, [dirty]);
}
