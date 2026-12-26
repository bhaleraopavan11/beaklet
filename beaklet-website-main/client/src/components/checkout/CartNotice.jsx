import { useShop } from '../../context/ShopContext.jsx';

/** Says why something left the cart without the customer asking for exactly that. */
export default function CartNotice() {
  const { cartNotice } = useShop();
  return cartNotice ? <p className="bkco-notice" role="status">{cartNotice}</p> : null;
}
