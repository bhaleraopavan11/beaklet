import { Link } from 'react-router-dom';

/** Shown on the cart and checkout pages when there is nothing in the cart. */
export default function EmptyCart() {
  return (
    <div className="bkco-empty">
      <p>Your cart is empty. Something might catch your eye.</p>
      <Link className="bkco-btn" to="/shop/">Continue exploring</Link>
    </div>
  );
}
