import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useShop } from '../../context/ShopContext.jsx';
import { useDialog } from '../../hooks/useDialog.js';

const DRAWER_LINKS = [
  ['Home', '/'], ['Shop', '/shop/'], ['Wishlist', '/wishlist/'], ['About', '/about/'], ['Contact', '/contact/'], ['FAQ', '/faq/'], ['My Account', '/my-account/'],
];

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></svg>
);
const ShopIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16l-1.2 13H5.2L4 7z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
);

/** Phone layout: top bar with burger + logo, slide-in menu, and the app-style tab bar at the bottom. */
export default function MobileChrome() {
  const { cartCount, wishlist, openCart, openSearch } = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // The stylesheet slides the drawer in when <body> has "bkm-open".
  useEffect(() => {
    document.body.classList.toggle('bkm-open', menuOpen);
    return () => document.body.classList.remove('bkm-open');
  }, [menuOpen]);
  useEffect(() => setMenuOpen(false), [pathname]);
  const drawer = useRef(null);
  useDialog(drawer, menuOpen, () => setMenuOpen(false));

  const inShop = /^\/(shop|product)\//.test(pathname);
  const inCart = /^\/(cart|checkout)\//.test(pathname);

  return (
    <>
      <header className="bkm-bar">
        <button className="bkm-burger" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
          <span /><span /><span />
        </button>
        <Link className="bkm-logo" to="/" aria-label="Beaklet home">
          <img className="bk-logo bk-logo--c" src="/media/brand/logo-stacked.svg" alt="Beaklet" />
          <img className="bk-logo bk-logo--w" src="/media/brand/logo-stacked-w.svg" alt="" aria-hidden="true" />
        </Link>
        <span className="bkm-acts">
          <Link className="bkm-wish" to="/wishlist/" aria-label="Wishlist">
            <i className="bk-ico bk-ico--heart" aria-hidden="true" />
            {wishlist.length > 0 && <i className="bk-wishcount">{wishlist.length}</i>}
          </Link>
          <button type="button" className="bkm-cart" aria-label="Cart" onClick={openCart}>
            <i className="bk-ico bk-ico--cart" aria-hidden="true" />
            {cartCount > 0 && <i>{cartCount}</i>}
          </button>
        </span>
      </header>

      {/* inert (as a string, for React 18) keeps Tab out of the closed menu */}
      <nav className="bkm-drawer" ref={drawer} inert={menuOpen ? undefined : ''} aria-label="Menu">
        <button className="bkm-close" aria-label="Close" onClick={() => setMenuOpen(false)}>&times;</button>
        <div className="bkm-brand"><img src="/media/brand/logo-stacked.svg" alt="Beaklet" /></div>
        <ul>
          {DRAWER_LINKS.map(([label, to]) => (
            <li key={to}><Link to={to}>{label}</Link></li>
          ))}
        </ul>
        <div className="bkm-drawer__foot">
          <a href="mailto:official@beaklet.com">official@beaklet.com</a>
          <p>Cities, Written in ink.</p>
        </div>
      </nav>
      <div className="bkm-backdrop" onClick={() => setMenuOpen(false)} />

      <nav className="bkt-bar" aria-label="Primary">
        <NavLink className={({ isActive }) => `bkt-tab${isActive ? ' on' : ''}`} to="/" end>
          <span className="bkt-ico"><HomeIcon /></span><span className="bkt-lbl">Home</span>
        </NavLink>
        <Link className={`bkt-tab${inShop ? ' on' : ''}`} to="/shop/">
          <span className="bkt-ico"><ShopIcon /></span><span className="bkt-lbl">Shop</span>
        </Link>
        <button type="button" className="bkt-tab bkt-tab--search" onClick={openSearch}>
          <span className="bkt-ico"><i className="bk-ico bk-ico--search" aria-hidden="true" /></span><span className="bkt-lbl">Search</span>
        </button>
        <Link className={`bkt-tab${inCart ? ' on' : ''}`} to="/cart/">
          <span className="bkt-ico"><i className="bk-ico bk-ico--cart" aria-hidden="true" />{cartCount > 0 && <i>{cartCount}</i>}</span>
          <span className="bkt-lbl">Cart</span>
        </Link>
        <Link className={`bkt-tab${pathname.startsWith('/my-account') ? ' on' : ''}`} to="/my-account/">
          <span className="bkt-ico"><i className="bk-ico bk-ico--user" aria-hidden="true" /></span><span className="bkt-lbl">Account</span>
        </Link>
      </nav>
    </>
  );
}
