import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { BOX_CONTENTS } from '../../content/editions.js';
import { useAccordion } from '../../hooks/useAccordion.js';

/** The two folding lists under the buy form: the details, then box contents / story / editions. */
export default function Accordions({ product }) {
  const specs = useRef(null);
  const more = useRef(null);
  useAccordion(specs, []);
  useAccordion(more, []);
  return (
    <>
      <div className="bkp-acc bkp-acc--specs" ref={specs}>
        <details open>
          <summary>The details</summary>
          <div>{product.details.map((p) => <p key={p}>{p}</p>)}</div>
        </details>
      </div>

      <div className="bkp-acc" ref={more}>
        <details>
          <summary>Box contents</summary>
          <div><p>{BOX_CONTENTS}</p></div>
        </details>
        <details>
          <summary>The story</summary>
          <div>{product.story.map((p) => <p key={p}>{p}</p>)}</div>
        </details>
        <details>
          <summary>Explore editions</summary>
          <div><p>Explore another story from Beaklet. <Link to="/shop/">Explore Beaklets</Link></p></div>
        </details>
      </div>
    </>
  );
}
