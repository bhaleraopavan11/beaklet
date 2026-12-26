import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useShopAnalytics } from '../../hooks/useShopAnalytics.js';
import { CardToolsProvider } from '../shop/CardTools.jsx';
import ContactDock from './ContactDock.jsx';
import Footer from './Footer.jsx';
import Header from './Header.jsx';
import MiniCart from './MiniCart.jsx';
import MobileChrome from './MobileChrome.jsx';
import ScrollProgress from './ScrollProgress.jsx';
import SearchOverlay from './SearchOverlay.jsx';
import Toast from './Toast.jsx';

/** On every page change: go to the top, or to the #anchor if the link has one. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      // wait a frame so the new page has rendered its anchors
      const id = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
      return () => cancelAnimationFrame(id);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return undefined;
  }, [pathname, hash]);
  return null;
}

/** The frame around every page: header, footer and the overlays. */
export default function Layout() {
  useShopAnalytics();
  return (
    <CardToolsProvider>
      <a className="bk-skip" href="#main">Skip to content</a>
      <ScrollManager />
      <ScrollProgress />
      <Header />
      <MobileChrome />
      <div className="uicore-body-content" id="main">
        {/* a page that is still downloading waits here, so the header and footer never blink away */}
        <Suspense fallback={<div className="bk-pageload" aria-busy="true" />}>
          <Outlet />
        </Suspense>
      </div>
      <Footer />
      <ContactDock />
      <MiniCart />
      <SearchOverlay />
      <Toast />
    </CardToolsProvider>
  );
}
