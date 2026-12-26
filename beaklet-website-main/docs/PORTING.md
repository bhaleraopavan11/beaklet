# Porting guide (WordPress → MERN)

How pages from the old WordPress site were rebuilt here. Read this before porting or changing a page.

## Where things are

| What | Where |
|---|---|
| Old page HTML, as served by WordPress (reference only) | `docs/wordpress-reference/pages/*.html` |
| Old interaction script, 4,000 lines (reference only) | `docs/wordpress-reference/beaklet.js` |
| The Beaklet stylesheet, carried over unchanged | `client/src/styles/legacy/beaklet.css`, `sections.css` |
| Films, 3D models, images, fonts | `client/public/media/…` (served at `/media/…`) |
| Pages | `client/src/pages/*.jsx` |
| Shop state (catalogue, cart, wishlist, toast, overlays) | `client/src/context/ShopContext.jsx` → `useShop()` |
| API calls | `client/src/lib/api.js` |

## Rules

1. **Keep the class names.** The stylesheet targets the old class names (`bkh-…`, `bkp-…`, `bks-…`, `bkc-…`, `bkx-…`, body classes). Copy the markup structure and class names exactly; convert to JSX (`className`, `style={{}}`, self-closing tags, `htmlFor`, camelCase SVG attributes).
2. **Do not edit `styles/legacy/*`.** New CSS for a page goes in `client/src/styles/pages/<page>.css`, imported at the top of the page component.
3. **Body classes** the stylesheet relies on are set with `useBodyClass('…')` (see the `body:` line for each page in the old HTML, e.g. `bk-kind-home bk-hashero home`, `single-product`).
4. **Internal links** use `<Link to="/shop/">` from `react-router-dom` (keep the trailing-slash addresses of the old site). Old absolute `https://beaklet.com/…` links become relative.
5. **Media paths.** `https://beaklet.com/wp-content/uploads/YYYY/MM/<file>` → `/media/img/<file>`. Films → `/media/videos/<key>-desktop.mp4`, `<key>-phone.mp4`, covers `<key>-desktop-cover.webp`, `<key>-phone-cover.webp`. 3D → `/media/models/pen-v5-<key>.glb`. Brand files (logos, `world-dots.svg`, favicons, `frame-border.png`, `watermark.png`) → `/media/brand/`. Audio → `/media/audio/`. Check the file exists in `client/public/media` before using it.
6. **Product data comes from `useShop()`** (`pens`, `productBySlug`, each with `slug, key, name, city, ink, pricePaise, tagline, shortDescription, details[], story[], nibs[{code,label}], images{main,pdp,cover,map}, model3d`). Never hard-code a price. Format money with `inr(paise)` from `lib/format.js`. Editorial copy that is not product data lives in `client/src/content/*.js`.
7. **Cart / wishlist / overlays** go through `useShop()`: `addToCart({ slug, nib, quantity, giftWrap, giftNote, inGiftBox })` (opens the cart drawer), `toggleWish(slug)`, `hasWish(slug)`, `openCart()`, `openSearch()`, `showToast(title, { slug, kind })`. Nothing talks to WooCommerce (`wc-ajax`, `/wp-json/…`) any more.
8. **Forms** post through `api.subscribe(email, 'newsletter' | 'launch')` and `api.sendMessage({ kind: 'contact' | 'return', name, email, phone, orderNumber, subject, message })`. Show the server's message on failure (`ApiError.message`, per-field `ApiError.fields`).
9. **Interactions are React.** State that changes what is shown → `useState`. Imperative animation (GSAP, canvas, scroll, pointer tracking) → a `useEffect` (or a hook in `client/src/hooks/`) that takes a ref, and **returns a cleanup** that removes every listener, timer, `requestAnimationFrame`, observer and GSAP tween it created (`gsap.context(() => {…}, ref)` + `ctx.revert()`). Import GSAP from the package: `import { gsap } from 'gsap'; import { ScrollTrigger } from 'gsap/ScrollTrigger';`. Never `document.querySelector` outside the component's own ref. Effects must survive React StrictMode (mount → unmount → mount).
10. **Reduced motion and touch**: use `prefersReducedMotion()` and `isTouch()` from `lib/format.js` the same way the old script used `BK_REDUCED` / `BK_TOUCH`.
11. Shared hooks already available: `useReveals(ref, deps)` (scroll fade-ups), `useCarousel(ref, deps)` (`.bkx` carousels), `useBodyClass`, `usePageTitle`, `useLocalStorage`. Shared component: `components/shop/ExploreCarousel.jsx`.
12. **3D viewer**: `import('@google/model-viewer')` lazily inside an effect (it is large), then render `<model-viewer>`.
13. Plain JavaScript (no TypeScript), function components, 2-space indent, single quotes, semicolons. Comments say *why*, in plain words. Keep accessibility attributes from the old markup (`aria-*`, `role`, `alt`).
