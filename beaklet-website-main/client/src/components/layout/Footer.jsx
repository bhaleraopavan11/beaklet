import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';

const FacebookIcon = () => (
  <svg viewBox="0 0 320 512" aria-hidden="true"><path d="M279.14 288l14.22-92.66h-88.91v-60.13c0-25.35 12.42-50.06 52.24-50.06h40.42V6.26S260.43 0 225.36 0c-73.22 0-121.08 44.38-121.08 124.72v70.62H22.89V288h81.39v224h100.17V288z" /></svg>
);
const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" />
  </svg>
);

function Newsletter() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', message: '' }); // idle | sending | done | error

  async function onSubmit(e) {
    e.preventDefault();
    setState({ status: 'sending', message: '' });
    try {
      await api.subscribe(email, 'newsletter');
      setEmail('');
      setState({ status: 'done', message: 'Thank you. We’ll write.' });
    } catch (err) {
      setState({ status: 'error', message: err.message });
    }
  }

  return (
    <form className="elementor-form" aria-label="Newsletter" onSubmit={onSubmit}>
      <input
        type="email"
        className="elementor-field"
        placeholder="Your email address"
        aria-label="Your email address"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button className="elementor-button" type="submit" disabled={state.status === 'sending'}>
        <span className="elementor-button-text">{state.status === 'sending' ? 'Sending…' : 'KEEP ME POSTED'}</span>
      </button>
      {state.message && (
        <p className={`bk-formnote bk-formnote--${state.status}`} role="status">{state.message}</p>
      )}
    </form>
  );
}

/** Site footer. Class names are kept from the old site so the carried-over stylesheet applies. */
export default function Footer() {
  return (
    <footer className="elementor elementor-87 elementor-location-footer">
      <div className="elementor-element elementor-element-db16f8a e-con e-parent">
        <div className="elementor-element elementor-element-520af91 e-con e-child">
          <div className="e-con-inner">
            <div className="bk-fcol">
              <div className="elementor-heading-title">NAVIGATION</div>
              <ul className="elementor-icon-list-items">
                <li><Link to="/">Home</Link></li>
                <li><Link to="/about/">About</Link></li>
                <li><Link to="/shop/">Shop</Link></li>
                <li><Link to="/contact/">Contact</Link></li>
              </ul>
            </div>
            <div className="bk-fcol">
              <div className="elementor-heading-title">INFORMATION</div>
              <ul className="elementor-icon-list-items">
                <li><Link to="/faq/">FAQ</Link></li>
                <li><Link to="/faq/#faq-guide">Filling and care guides</Link></li>
                <li><Link to="/contact/">Help with your Beaklet</Link></li>
                <li><Link to="/privacy-policy/">Privacy Policy</Link></li>
                <li><Link to="/terms-and-conditions/">Terms and Conditions</Link></li>
                <li><Link to="/refund-and-returns/">Refund &amp; Returns</Link></li>
                <li><Link to="/shipping-policy/">Shipping Policy</Link></li>
              </ul>
            </div>
            <div className="bk-fcol">
              <div className="elementor-heading-title">CONTACT</div>
              <ul className="elementor-icon-list-items">
                <li><a href="mailto:official@beaklet.com">official@beaklet.com</a></li>
                <li><a href="tel:+918652652512">+91 86526 52512</a></li>
              </ul>
            </div>
            <div className="bk-fcol">
              <div className="elementor-element-59a1700">
                <p><strong>A note from us, now and then.</strong></p>
                <p>New chapters, small discoveries and occasional reasons to pick up a Beaklet.</p>
                <p>Leave your email. We’ll write.</p>
              </div>
              <div className="elementor-element-8ff411a"><Newsletter /></div>
              <div className="bk-consent">
                <p>By signing up, you agree to receive emails from Beaklet. See our <Link to="/privacy-policy/">Privacy Policy</Link>.</p>
              </div>
              <div className="elementor-social-icons-wrapper">
                <a className="elementor-social-icon" href="https://www.facebook.com/official.beaklet" target="_blank" rel="noreferrer" aria-label="Beaklet on Facebook"><FacebookIcon /></a>
                <a className="elementor-social-icon" href="https://www.instagram.com/official.beaklet/" target="_blank" rel="noreferrer" aria-label="Beaklet on Instagram"><InstagramIcon /></a>
              </div>
            </div>
          </div>
        </div>
        <div className="elementor-element elementor-element-8bde64e elementor-widget">
          <img src="/media/brand/logo-stacked.svg" width="968" height="364" alt="Beaklet" loading="lazy" />
        </div>
        <div className="elementor-element elementor-element-2d14b6f elementor-widget">
          <div className="elementor-heading-title">We make the world write again. &nbsp;&nbsp; © {new Date().getFullYear()} Beaklet, a brand of Clotite Private Limited</div>
        </div>
      </div>
    </footer>
  );
}
