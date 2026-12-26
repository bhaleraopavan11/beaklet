import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { GIFT_WRAP_PAISE } from '../lib/format.js';
import { item as analyticsItem, track } from '../lib/analytics.js';
import { boxOf, removeLines } from '../lib/giftBox.js';
import { useLocalStorage } from '../hooks/useLocalStorage.js';
import { AuthProvider } from './AuthContext.jsx';

/**
 * One place for everything the shop needs to remember:
 *   - the catalogue (loaded once from /api/products)
 *   - the cart and the wishlist (kept in the browser's localStorage)
 *   - which overlay is open (cart drawer, search) and the toast message
 *
 * The cart only stores WHAT the customer chose. Prices always come from the
 * catalogue here, and are checked again by the server when the order is placed.
 */
const ShopContext = createContext(null);

export const MAX_QTY = 500;

// Lines that may be merged share a key: separate gift boxes and different wrapping notes never do.
const lineKey = (i) =>
  [i.slug, i.nib || '', i.giftWrap ? 'gift' : '', i.inGiftBox ? 'box' : '']
    .concat(i.boxId || [], (i.giftWrap && i.giftNote) || [])
    .join('|');

/** Whatever was asked for, in the shape the cart stores. */
function toLine(item) {
  const line = {
    slug: item.slug,
    nib: item.nib || '',
    quantity: Math.min(MAX_QTY, Math.max(1, Number.parseInt(item.quantity, 10) || 1)),
    giftWrap: Boolean(item.giftWrap),
    giftNote: item.giftWrap || item.inGiftBox ? String(item.giftNote || '').slice(0, 200) : '',
    inGiftBox: Boolean(item.inGiftBox),
  };
  if (line.inGiftBox && item.boxId) line.boxId = item.boxId;
  line.key = lineKey(line);
  return line;
}

function addLine(items, next) {
  // compared by lineKey, so lines saved before the key changed still merge
  const found = items.find((i) => lineKey(i) === next.key);
  if (!found) return [...items, next];
  return items.map((i) => (i === found ? { ...i, quantity: Math.min(MAX_QTY, i.quantity + next.quantity) } : i));
}

export function ShopProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [cart, setCart] = useLocalStorage('bk_cart_v1', []);
  const [wishlist, setWishlist] = useLocalStorage('bk_wishlist_v1', []);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastId = useRef(0);

  // A coupon can arrive in any link (?coupon=CODE). Remember it so it is still there at checkout.
  const [couponCode, setCouponCode] = useLocalStorage('bk_coupon_v1', '');
  const { search } = useLocation();
  useEffect(() => {
    const code = new URLSearchParams(search).get('coupon');
    if (code) setCouponCode(code.trim().toUpperCase().slice(0, 40));
  }, [search, setCouponCode]);

  const loadProducts = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    // A couple of quiet retries: covers a server that is still starting or a brief network drop.
    const attempt = (triesLeft) =>
      api.products().catch((e) => {
        if (triesLeft <= 0) throw e;
        return new Promise((resolve) => setTimeout(resolve, 1200)).then(() => attempt(triesLeft - 1));
      });
    attempt(3)
      .then((list) => !cancelled && setProducts(list))
      .catch((e) => !cancelled && setLoadError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(loadProducts, [loadProducts]);

  const pens = useMemo(() => products.filter((p) => p.type === 'pen'), [products]);
  const productBySlug = useCallback((slug) => products.find((p) => p.slug === slug) || null, [products]);

  // ---- toast ----
  const showToast = useCallback((title, options = {}) => {
    toastId.current += 1;
    setToast({ id: toastId.current, title, ...options });
  }, []);
  const hideToast = useCallback(() => setToast(null), []);

  // ---- cart ----
  const [cartNotice, setCartNotice] = useState('');
  const [restores, setRestores] = useState(0);

  // Counted where the customer adds, not by watching the cart: another tab or a restored cart is not an "add".
  const trackAdd = useCallback(
    (slug, quantity) => {
      const product = quantity > 0 && productBySlug(slug);
      if (!product) return;
      track('add_to_cart', { currency: 'INR', value: (product.pricePaise * quantity) / 100, items: [analyticsItem(product, quantity)] });
    },
    [productBySlug]
  );

  const addToCart = useCallback(
    (item, { silent = false } = {}) => {
      const next = toLine(item);
      setCart((items) => addLine(items, next));
      setCartNotice('');
      trackAdd(next.slug, next.quantity);
      if (!silent) setCartOpen(true); // same as the old site: adding opens the cart drawer
    },
    [setCart, trackAdd]
  );

  /** Replaces the cart with a saved one, so opening the email link twice does not double it. */
  const restoreCart = useCallback(
    (items) => {
      setCart(items.map(toLine).reduce(addLine, []));
      setCartNotice('');
      setRestores((n) => n + 1);
    },
    [setCart]
  );

  // A saved product that is no longer sold has no line to show, yet would still block checkout: take it out.
  // Runs only after a catalogue has arrived (a failed load leaves `products` empty), and after a restore.
  // Not on every cart change: another tab may know about a newer product than this one does.
  useEffect(() => {
    if (!products.length) return;
    const { items, lostBox } = removeLines(cart, (i) => !productBySlug(i.slug));
    if (items.length === cart.length) return;
    setCart(items);
    setCartNotice(
      lostBox
        ? 'We removed a gift box from your cart because one of its pens is no longer sold.'
        : 'We removed something from your cart because it is no longer sold.'
    );
  }, [products, restores]); // eslint-disable-line react-hooks/exhaustive-deps

  // The quantity of a pen inside a gift box is fixed: a box holds one of each.
  const setQuantity = useCallback(
    (key, quantity) => {
      const line = cart.find((i) => i.key === key);
      if (!line || line.inGiftBox) return;
      const next = Math.min(MAX_QTY, Math.max(1, quantity));
      setCart((items) => items.map((i) => (i.key === key ? { ...i, quantity: next } : i)));
      trackAdd(line.slug, next - line.quantity);
    },
    [cart, setCart, trackAdd]
  );
  const removeItem = useCallback(
    (key) => {
      const { items, lostBox } = removeLines(cart, (i) => i.key === key);
      setCart(items);
      setCartNotice(lostBox ? 'A gift box needs at least 2 pens, so we removed the whole box.' : '');
    },
    [cart, setCart]
  );
  /** Removes every pen of the box this line is in. */
  const removeBox = useCallback(
    (line) => {
      setCart((items) => items.filter((i) => boxOf(i) !== boxOf(line)));
      setCartNotice('');
    },
    [setCart]
  );
  const clearCart = useCallback(() => {
    setCart([]);
    setCartNotice('');
  }, [setCart]);

  // Cart lines joined with their products. Lines whose product no longer exists are dropped.
  const cartLines = useMemo(() => {
    if (!products.length) return [];
    return cart
      .map((item) => {
        const product = productBySlug(item.slug);
        if (!product) return null;
        const nib = product.nibs?.find((n) => n.code === item.nib);
        const unitPaise = product.pricePaise + (item.giftWrap ? GIFT_WRAP_PAISE : 0);
        return { ...item, product, nibLabel: nib ? nib.label : '', unitPaise, linePaise: unitPaise * item.quantity };
      })
      .filter(Boolean);
  }, [cart, products, productBySlug]);

  const cartCount = useMemo(() => cart.reduce((n, i) => n + i.quantity, 0), [cart]);
  const cartTotalPaise = useMemo(() => cartLines.reduce((n, l) => n + l.linePaise, 0), [cartLines]);

  // ---- wishlist ----
  const hasWish = useCallback((slug) => wishlist.includes(slug), [wishlist]);
  const toggleWish = useCallback(
    (slug) => {
      const saved = wishlist.includes(slug);
      setWishlist(saved ? wishlist.filter((s) => s !== slug) : [slug, ...wishlist]);
      showToast(saved ? 'Removed from wishlist' : 'Saved to wishlist', { slug, kind: 'wish' });
      return !saved;
    },
    [wishlist, setWishlist, showToast]
  );

  const value = useMemo(
    () => ({
      products, pens, loading, loadError, loadProducts, productBySlug,
      cart, cartLines, cartCount, cartTotalPaise, cartNotice, addToCart, restoreCart, setQuantity, removeItem, removeBox, clearCart,
      wishlist, hasWish, toggleWish,
      couponCode, setCouponCode,
      cartOpen, openCart: () => setCartOpen(true), closeCart: () => setCartOpen(false),
      searchOpen, openSearch: () => setSearchOpen(true), closeSearch: () => setSearchOpen(false),
      toast, showToast, hideToast,
    }),
    [
      products, pens, loading, loadError, loadProducts, productBySlug,
      cart, cartLines, cartCount, cartTotalPaise, cartNotice, addToCart, restoreCart, setQuantity, removeItem, removeBox, clearCart,
      wishlist, hasWish, toggleWish, couponCode, setCouponCode, cartOpen, searchOpen, toast, showToast, hideToast,
    ]
  );

  // The signed-in customer lives next to the shop state, so every page under the shop can ask for it.
  return (
    <ShopContext.Provider value={value}>
      <AuthProvider>{children}</AuthProvider>
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used inside <ShopProvider>');
  return ctx;
}
