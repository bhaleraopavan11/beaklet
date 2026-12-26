import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { FAQ } from '../../content/editions.js';
import { useAccordion } from '../../hooks/useAccordion.js';

/** "Get to know your Beaklet": four questions that open smoothly. */
export default function Faq() {
  const list = useRef(null);
  useAccordion(list, []);
  return (
    <section className="bkp-faq">
      <p className="bkp-faq__pre">{FAQ.pre}</p>
      <h2>{FAQ.heading}</h2>
      <div className="bkp-faq__list" ref={list}>
        {FAQ.items.map((item) => (
          <details key={item.q} open={item.open}>
            <summary>{item.q}</summary>
            <div>{item.a.map((p) => <p key={p}>{p}</p>)}</div>
          </details>
        ))}
      </div>
      <p className="bkp-faq__still">{FAQ.still}</p>
      <Link className="bkp-faq__cta" to="/contact/">{FAQ.cta}</Link>
    </section>
  );
}
