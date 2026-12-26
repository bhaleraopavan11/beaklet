import { useEffect } from 'react';

/**
 * Keep the last two words of every text block on one line (no single word alone on a line).
 * Only touches fixed text inside `rootRef`, and puts the original spaces back on cleanup.
 */
export function useHomeNoWidows(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const changed = [];
    root.querySelectorAll('p, li, h1, h2, h3, h4, .bkh-spec2__item span').forEach((el) => {
      if (el.textContent.trim().split(/\s+/).length < 4) return;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      let last = null;
      while ((n = walker.nextNode())) { if (/\S/.test(n.nodeValue)) last = n; }
      if (!last) return;
      const before = last.nodeValue;
      const after = before.replace(/\s+(\S+\s*)$/, '\u00a0$1');
      if (after !== before) { changed.push([last, before]); last.nodeValue = after; }
    });
    return () => changed.forEach(([node, text]) => { node.nodeValue = text; });
  }, [rootRef]);
}
