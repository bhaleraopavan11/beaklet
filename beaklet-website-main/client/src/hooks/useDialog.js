import { useEffect, useRef } from 'react';

const CAN_FOCUS = 'a[href], button, input, select, textarea, [tabindex]';

// Dialogs open right now, newest last: only the top one answers Tab and Escape.
const stack = [];

/** Everything Tab can reach inside `node`, also inside shadow roots (the 3D viewer keeps its controls there). */
function tabbable(node, found = []) {
  for (const el of node.children) {
    if (el.matches(CAN_FOCUS) && !el.disabled && el.tabIndex >= 0 && el.getClientRects().length
      && getComputedStyle(el).visibility !== 'hidden') found.push(el);
    tabbable(el.shadowRoot || el, found);
  }
  return found;
}

function focused() {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

/**
 * Keyboard behaviour shared by every pop-up and drawer: focus moves in when it opens, Tab stays inside,
 * Escape closes it, and focus goes back to whatever opened it.
 * Call it after the hook that makes the dialog visible: something hidden cannot take focus.
 *
 * @param {React.RefObject<HTMLElement>} ref  the dialog box
 * @param {boolean}  open
 * @param {function} onClose
 * @param {string}   [first]  selector for the control to focus (default: the first one)
 */
export function useDialog(ref, open, onClose, first) {
  // kept in a ref so a new onClose function on every render does not reopen the dialog
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const box = ref.current;
    if (!open || !box) return undefined;
    const opener = document.activeElement;
    const id = {};
    stack.push(id);

    const moveIn = () => {
      if (box.contains(document.activeElement)) return;
      const el = (first && box.querySelector(first)) || tabbable(box)[0];
      el?.focus({ preventScroll: true });
    };
    moveIn();
    const retry = setTimeout(moveIn, 100); // some dialogs fade in and are still hidden on the first try

    const onKey = (e) => {
      if (stack[stack.length - 1] !== id) return;
      if (e.key === 'Escape') {
        close.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const all = tabbable(box);
      const at = all.indexOf(focused());
      const leaving = at === -1 || (e.shiftKey ? at === 0 : at === all.length - 1);
      if (!leaving || !all.length) return;
      e.preventDefault();
      all[e.shiftKey ? all.length - 1 : 0].focus();
    };
    document.addEventListener('keydown', onKey);

    return () => {
      clearTimeout(retry);
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(id), 1);
      // only hand focus back if it has not already moved somewhere else on the page
      const now = document.activeElement;
      if (now === document.body || box.contains(now)) opener?.focus?.({ preventScroll: true });
    };
  }, [ref, open, first]);
}
