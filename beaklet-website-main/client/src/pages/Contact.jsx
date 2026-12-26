import BackLink from '../components/layout/BackLink.jsx';
import { useRef } from 'react';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { useReveals } from '../hooks/useReveals.js';
import ContactForm from '../components/forms/ContactForm.jsx';

export default function Contact() {
  const ref = useRef(null);
  usePageTitle('Contact');
  useBodyClass('bk-kind-contact');
  useReveals(ref);

  return (
    <main ref={ref} className="bkc">
      <BackLink />
      <section className="bkc-contact">
        <div className="bkc-contact__aside">
          <h1>What’s on your mind?</h1>
          <p>A question about a Beaklet. Help with an order. Something that isn’t quite working. Tell us a little about it, and we’ll take it from there.</p>
          <div className="bkc-contact__block"><span className="bkc-eyebrow">Write to us</span><p><a href="mailto:official@beaklet.com">official@beaklet.com</a></p></div>
          <div className="bkc-contact__block"><span className="bkc-eyebrow">Call us</span><p><a href="tel:+918652652512">+91 86526 52512</a></p></div>
          <div className="bkc-contact__block"><span className="bkc-eyebrow">Registered office</span><p>Clotite Private Limited<br />A-3804, Floor 38, T8 Lodha Altia, Wadala Truck Terminal Road, Antop Hill, Mumbai, Maharashtra 400037<br />GSTIN 27AAMCC6526C1ZP</p></div>
        </div>
        <div className="bkc-form bkc-form--live">
          <ContactForm />
        </div>
      </section>
    </main>
  );
}
