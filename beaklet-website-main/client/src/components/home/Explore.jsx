import { Link } from 'react-router-dom';
import ExploreCarousel from '../shop/ExploreCarousel.jsx';

export default function Explore() {
  return (
    <section className="bkh-explore">
      <h2>Which one caught your eye?</h2>
      <p className="bkh-explore__sub">That’s usually a good place to start.</p>
      <ExploreCarousel onHome />
      <Link to="/shop/" className="bkh-shopall">&#8594; Discover your Beaklet</Link>
    </section>
  );
}
