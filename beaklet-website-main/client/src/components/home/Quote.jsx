import { Link } from 'react-router-dom';

export default function Quote() {
  return (
    <section className="bkh-quote bkh-quote--left">
      <div className="bkh-quote__copy">
        <h2 className="bkh-quote__h">Why does a Beaklet exist?</h2>
        <div className="bkh-quote__body">
          <p className="bkh-quote__lead">Every story starts somewhere.</p>
          <p>Ours started with a hornbill and a resemblance we couldn’t unsee. A beak. A nib. A reason to bring more of the world into a pen.</p>
          <p>The next story is yours.</p>
        </div>
        <Link to="/about/" className="bkh-quote__cta">Read our story <span>&rarr;</span></Link>
      </div>
      <img
        decoding="async"
        className="bkh-quote__mark"
        src="/media/img/hornbill-mark-construction.png"
        alt="The Beaklet hornbill mark and its construction lines"
        loading="lazy"
      />
    </section>
  );
}
