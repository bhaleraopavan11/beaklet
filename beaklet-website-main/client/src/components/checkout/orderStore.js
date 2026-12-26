// What the browser remembers about orders, for this tab only (sessionStorage).

const read = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the order still works, only reload comfort is lost */
  }
};

// The secret that lets a guest open their own order page.
export const saveOrderToken = (number, token) => write(`bk_order_${number}`, token);
export const orderToken = (number) => read(`bk_order_${number}`) || '';

// An online order that is waiting for payment. Kept so another try pays for THIS order, not a copy.
const PENDING = 'bk_pending_order';
export const pendingOrder = () => read(PENDING);
export const setPendingOrder = (pending) => write(PENDING, pending);

/** Proof for the server that the waiting order is ours: it may then replace it, or not count it against us. */
export function previousOrder() {
  const number = pendingOrder()?.order.number;
  return number ? { number, token: orderToken(number) } : undefined;
}
