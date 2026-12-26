import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/layout/Layout.jsx';
import Home from './pages/Home.jsx';

// Every page other than Home is loaded only when it is first visited.
const Shop = lazy(() => import('./pages/Shop.jsx'));
const Product = lazy(() => import('./pages/Product.jsx'));
const GiftBox = lazy(() => import('./pages/GiftBox.jsx'));
const Wishlist = lazy(() => import('./pages/Wishlist.jsx'));
const Cart = lazy(() => import('./pages/Cart.jsx'));
const Checkout = lazy(() => import('./pages/Checkout.jsx'));
const OrderPlaced = lazy(() => import('./pages/OrderPlaced.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Contact = lazy(() => import('./pages/Contact.jsx'));
const Faq = lazy(() => import('./pages/Faq.jsx'));
const Legal = lazy(() => import('./pages/Legal.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const RestoreCart = lazy(() => import('./pages/RestoreCart.jsx'));
const Account = lazy(() => import('./pages/account/Account.jsx'));
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

// The addresses are the same as on the old WordPress site, so existing links and search results keep working.
export default function App() {
  return (
    <Suspense fallback={<div className="bk-pageload" aria-busy="true" />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="product/gift-box" element={<GiftBox />} />
          <Route path="product/:slug" element={<Product />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order-placed/:number" element={<OrderPlaced />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="faq" element={<Faq />} />
          <Route path="shipping-policy" element={<Legal page="shipping-policy" />} />
          <Route path="refund-and-returns" element={<Legal page="refund-and-returns" />} />
          <Route path="terms-and-conditions" element={<Legal page="terms-and-conditions" />} />
          <Route path="privacy-policy" element={<Legal page="privacy-policy" />} />
          <Route path="product-category/*" element={<Navigate to="/shop/" replace />} />
          <Route path="my-account/*" element={<Account />} />
          <Route path="cart/restore/:token" element={<RestoreCart />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {/* the admin has its own frame: no shop header, footer or cart */}
        <Route path="/admin/*" element={<AdminApp />} />
      </Routes>
    </Suspense>
  );
}
