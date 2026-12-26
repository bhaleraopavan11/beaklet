import BackLink from '../components/layout/BackLink.jsx';
import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { useReveals } from '../hooks/useReveals.js';
import { prefersReducedMotion } from '../lib/format.js';

export default function Faq() {
  const ref = useRef(null);
  const { hash } = useLocation();
  const navigate = useNavigate();
  usePageTitle('FAQ');
  useBodyClass('bk-kind-faq');
  useReveals(ref);

  // The browser does not jump to #sections by itself in a single-page app (the footer links to /faq/#faq-guide),
  // so scroll to the section named in the address whenever it changes.
  useEffect(() => {
    if (!hash || !ref.current) return undefined;
    const id = decodeURIComponent(hash.slice(1));
    const t = setTimeout(() => {
      const el = ref.current && ref.current.querySelector(`[id="${id}"]`);
      if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }, 60);
    return () => clearTimeout(t);
  }, [hash]);

  // Category cards jump to their section; going through the router keeps the address in step.
  function onCatClick(e) {
    const a = e.target.closest('a.bkc-cat');
    if (!a) return;
    e.preventDefault();
    navigate({ hash: a.getAttribute('href') }, { replace: true });
  }

  return (
    <main ref={ref} className="bkc">
      <BackLink />
      <section className="bkc-faqhero">
      <span className="bkc-pill">A little help</span>
      <h1>Get to know your Beaklet.</h1>
      <p>Choosing one. Filling one. Getting the ink flowing again. Here are a few useful things to know.</p>
      </section>
      <section className="bkc-cats" onClick={onCatClick}>
      <a className="bkc-cat" href="#faq-orders"><span className="bkc-cat__ic">&#9671;</span><h4>Orders &amp; delivery</h4><p>Finding your order and knowing what happens next.</p></a>
      <a className="bkc-cat" href="#faq-first-page"><span className="bkc-cat__ic">&#9671;</span><h4>Your Beaklet &amp; the first page</h4><p>Choosing, filling, writing and caring for your Beaklet.</p></a>
      <a className="bkc-cat" href="#faq-returns"><span className="bkc-cat__ic">&#9671;</span><h4>Returns &amp; warranty</h4><p>Help when something is not quite right.</p></a>
      <a className="bkc-cat" href="#faq-about"><span className="bkc-cat__ic">&#9671;</span><h4>About Beaklet</h4><p>The bird, the stories and a few other questions.</p></a>
      </section>
      <section className="bkc-faqlist">
      <h2 id="faq-first-page">Your Beaklet &amp; the first page</h2>
      <details open>
      <summary>How does a Beaklet write?</summary>
      <div><p>A Beaklet is a refillable writing instrument. Ink flows from the converter through the feed to the nib, then onto your page.</p><p>If this is your first Beaklet, the filling and care guide below will help you get started.</p></div>
      </details>
      <details>
      <summary>What comes in the box?</summary>
      <div><p>Each box contains one Beaklet pen and an instruction booklet with guidance on setting up, using and caring for your pen.</p></div>
      </details>
      <details>
      <summary>Which edition should I choose?</summary>
      <div><p>Start with the one that catches your attention. Each edition carries its own story through its colours and inspiration. Open the product page to explore the design and check its writing options.</p><p>You might recognise a place. You might simply like the way two colours sit together. Both are good beginnings.</p></div>
      </details>
      <details>
      <summary>Which nib should I choose?</summary>
      <div><p>Every Beaklet comes with a choice of two nib grades: Fine (F) and Extra Fine (EF). A finer nib makes a narrower line; a broader nib leaves a wider one. Your handwriting, paper and ink also affect how the line looks.</p><p>If you are unsure, tell us how you like to write. We will help you understand the available options.</p></div>
      </details>
      <details>
      <summary>What ink should I use?</summary>
      <div><p>Use ink made for refillable writing instruments with a nib and feed. Other inks can clog the feed and interrupt the flow.</p><p>When changing ink colours, clean the Beaklet first so the old ink does not mix with the new one.</p></div>
      </details>
      <details>
      <summary>Can I use cartridges?</summary>
      <div><p>Please check the compatible cartridge format listed for your edition. Cartridges and converters need to fit the Beaklet correctly. If you are unsure, ask us before choosing a refill.</p></div>
      </details>
      <h2 id="faq-guide">Let’s get some ink flowing.</h2>
      <ol><li><strong>Unscrew the barrel.</strong> Hold the grip section and twist the barrel anticlockwise.</li><li><strong>Remove the converter.</strong> Gently pull out the converter from the back of the nib section.</li><li><strong>Fill with ink.</strong> Dip the nib fully into the ink bottle. Turn the converter knob until it fills with ink.</li><li><strong>Reattach the converter.</strong> Push the converter firmly back into place. Screw the barrel back on.</li><li><strong>Give it a moment.</strong> Let ink reach the nib, then try a few light strokes on paper. Avoid pressing hard.</li></ol><p className="bkc-faqlist__note">Not writing yet? Give it a moment. Some beginnings take a little longer.</p>			<h2 id="faq-care">Cleaning and storage</h2>
      <details>
      <summary>When should I clean it?</summary>
      <div><p>When changing ink colours, after the Beaklet has been unused for a few weeks, or when the writing becomes dry or uneven. A rinse can help clear dried ink from the feed.</p></div>
      </details>
      <details>
      <summary>How do I clean it?</summary>
      <div><p>Remove the converter or cartridge and empty any remaining ink. Flush the nib section with room-temperature water until it runs clear.</p><p>If ink has dried inside, soak the nib section in clean water for a few hours, then rinse again. Shake off excess water gently and let the section dry on a soft cloth before refilling.</p><p>Avoid hot water, alcohol, bleach and household cleaners.</p></div>
      </details>
      <details>
      <summary>How should I store it?</summary>
      <div><p>Keep the cap on when you are not writing. For a longer break, clean the Beaklet and store it empty, dry and capped.</p><p>When carrying it, keep the nib pointing up where possible. Your pockets will appreciate the consideration.</p></div>
      </details>
      <details>
      <summary>The Beaklet is skipping or feels scratchy. What should I do?</summary>
      <div><p>Check that it has ink and try a light touch on the page. If the Beaklet has been unused or the flow is uneven, clean the nib section and refill it.</p><p>If the problem continues, contact us with your order details and a description of what is happening. Avoid bending the nib or attempting a repair yourself.</p></div>
      </details>
      <h2 id="faq-orders">Orders &amp; delivery</h2>
      <details>
      <summary>Where can I buy a Beaklet?</summary>
      <div><p>You can buy directly from the official Beaklet website and at our in-person activations. Details of an activation will state where to find us.</p></div>
      </details>
      <details>
      <summary>When will my pre-order be dispatched?</summary>
      <div><p>Pre-orders will be dispatched within 10-12 days from the pre-order.</p></div>
      </details>
      <details>
      <summary>Where do you deliver, and how long does it take?</summary>
      <div><p>We currently deliver across India. In-stock orders are typically delivered within 5-7 days of the order, depending on the delivery location.</p></div>
      </details>
      <details>
      <summary>How much is shipping?</summary>
      <div><p>Free shipping is available on all orders. Cash on delivery orders carry a ₹50 convenience fee.</p></div>
      </details>
      <details>
      <summary>How can I track my order?</summary>
      <div><p>You will receive order and tracking updates by email.</p><p>If you need help finding your order, contact us with your order number.</p></div>
      </details>
      <details>
      <summary>Can I change or cancel an order?</summary>
      <div><p>Orders can be cancelled until they have been shipped. Once an order has been dispatched, cancellation will no longer be possible.</p><p>Contact us with your order number and the change you would like to make.</p></div>
      </details>
      <details>
      <summary>Can I send a Beaklet as a gift?</summary>
      <div><p>Yes. Gift wrapping and a card are available for ₹100 per Beaklet. Choose “Make this a gift” on the product page and add a note for the recipient.</p></div>
      </details>
      <h2 id="faq-returns">Returns &amp; warranty</h2>
      <details>
      <summary>Can I return my Beaklet?</summary>
      <div><p>You can return your Beaklet within 48 hours of delivery, as long as the pen is unused and has not been inked. We cover the return shipping cost.</p><p>Use the <Link to="/refund-and-returns/#refund-form">return request form</Link> to tell us what happened.</p></div>
      </details>
      <details>
      <summary>Something arrived damaged or incorrect. What should I do?</summary>
      <div><p>Any damaged or defective Beaklet must be reported within 7 days of delivery.</p><p>Please contact us with your order number, a description of the issue and clear photographs of the Beaklet and packaging. We will review the details and guide you through the next steps.</p></div>
      </details>
      <details>
      <summary>Does my Beaklet come with a warranty?</summary>
      <div><p>Beaklets do not come with a warranty. However, if you encounter any issues with your Beaklet, we will be happy to assist and resolve the issue.</p></div>
      </details>
      <details>
      <summary>How do I get help with an issue?</summary>
      <div><p>Send your order number or proof of purchase, a brief description of the issue, and clear photographs where useful. We will review the details and explain the next steps.</p></div>
      </details>
      <h2 id="faq-about">About Beaklet</h2>
      <details>
      <summary>Why the Hornbill?</summary>
      <div><p>We found a small resemblance between a bird’s beak and the nib of a writing instrument. It stayed with us. The Hornbill became part of our design and the curious character at the heart of our story.</p></div>
      </details>
      <details>
      <summary>Why are Beaklets inspired by cities?</summary>
      <div><p>Places leave us with more than photographs. A colour, a rhythm or a way of noticing can stay with you long after you leave. Your Beaklet carries some of those stories, ready for the ones you will add.</p></div>
      </details>
      <p className="bkc-faqlist__still">Still have a question? We’re here to help.</p>
      <Link className="bkc-btn" to="/contact/">Ask us</Link>
      </section>
    </main>
  );
}
