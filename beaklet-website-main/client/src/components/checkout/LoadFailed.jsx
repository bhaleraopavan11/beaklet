import { useShop } from '../../context/ShopContext.jsx';
import '../../styles/pages/checkout.css';

/** The catalogue did not load. Say so, instead of looking like an empty cart or a missing page. */
export default function LoadFailed() {
  const { loadProducts } = useShop();
  return (
    <div className="bkco-empty">
      <p role="alert">We could not load the shop. Please check your connection.</p>
      <button type="button" className="bkco-btn" onClick={loadProducts}>Try again</button>
    </div>
  );
}
