import { useEffect } from 'react';

/**
 * Add class names to <body> while a component is on screen.
 * The stylesheet carried over from the old site styles whole pages by body class
 * (for example "bk-hashero" makes the header sit transparent over a hero film).
 */
export function useBodyClass(classNames, active = true) {
  useEffect(() => {
    if (!active || !classNames) return undefined;
    const list = classNames.split(/\s+/).filter(Boolean);
    document.body.classList.add(...list);
    return () => document.body.classList.remove(...list);
  }, [classNames, active]);
}
