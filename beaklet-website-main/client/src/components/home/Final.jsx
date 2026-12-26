import { Link } from 'react-router-dom';
import { FINAL_SHELF } from '../../content/home.js';

export default function Final() {
  return (
    <section className="bkh-final">
      <div className="bkh-final__shelf bkh-final__shelf--3" aria-hidden="true">
        {FINAL_SHELF.map((src) => <img src={src} alt="" loading="lazy" decoding="async" key={src} />)}
      </div>
      <h2>Pick up a Beaklet.</h2>
      <p>Let’s see where this goes.</p>
      <Link to="/shop/" className="bkh-final__cta">Discover your Beaklet <span>&rarr;</span></Link>
    </section>
  );
}
