import { Link } from 'react-router-dom';
import { useShop } from '../../context/ShopContext.jsx';

/**
 * Desktop header: links on the left, logo in the middle, icons on the right.
 * (Phones use <MobileChrome> instead; the stylesheet hides this below 1025px.)
 *
 * The "elementor-…" class names are kept from the old site on purpose: the
 * carried-over stylesheet (styles/legacy/beaklet.css) targets them.
 */
export default function Header() {
  const { cartCount, wishlist, openCart, openSearch } = useShop();
  return (
    <header className="elementor elementor-86 elementor-location-header">
      <div className="elementor-element elementor-element-1f70e43 e-con e-parent">
        <div className="e-con-inner">
          <nav className="elementor-element elementor-element-6b66114 e-con e-child" aria-label="Primary">
            <div className="e-con-inner">
              <div className="elementor-widget-heading"><div className="elementor-heading-title"><Link to="/">HOME</Link></div></div>
              <div className="elementor-widget-heading"><div className="elementor-heading-title"><Link to="/shop/">SHOP</Link></div></div>
              <div className="elementor-widget-heading"><div className="elementor-heading-title"><Link to="/about/">ABOUT</Link></div></div>
            </div>
          </nav>
          <div className="elementor-element elementor-element-c75047d e-con e-child">
            <div className="e-con-inner">
              <div className="elementor-element elementor-element-700207c elementor-widget-heading">
                <div className="elementor-heading-title">
                  <Link to="/" aria-label="Beaklet home">
                    <img className="bk-logo bk-logo--c" src="/media/brand/logo-stacked.svg" alt="Beaklet" />
                    <img className="bk-logo bk-logo--w" src="/media/brand/logo-stacked-w.svg" alt="" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
          <div className="elementor-element elementor-element-17450e3 e-con e-child">
            <div className="e-con-inner">
              <div className="elementor-menu-cart__toggle elementor-button-wrapper">
                <span className="bk-hacts">
                  <button className="bk-hact bk-hact--search" type="button" aria-label="Search" onClick={openSearch}>
                    <i className="bk-ico bk-ico--search" aria-hidden="true" />
                  </button>
                  <Link className="bk-hact bk-hact--wish" to="/wishlist/" aria-label="Wishlist">
                    <i className="bk-ico bk-ico--heart" aria-hidden="true" />
                    <i className="bk-wishcount" hidden={!wishlist.length}>{wishlist.length}</i>
                  </Link>
                  <Link className="bk-hact" to="/my-account/" aria-label="Account">
                    <i className="bk-ico bk-ico--user" aria-hidden="true" />
                  </Link>
                </span>
                <button
                  type="button"
                  className="elementor-menu-cart__toggle_button elementor-button"
                  aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
                  onClick={openCart}
                >
                  <span className="elementor-button-icon">
                    <span className={`elementor-button-icon-qty${cartCount ? '' : ' bk-qty-zero'}`}>{cartCount}</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
