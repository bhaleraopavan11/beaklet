import { Link } from 'react-router-dom';
import ReturnForm from '../components/forms/ReturnForm.jsx';

// Legal text, copied word for word from the old site. Do not rephrase: these are legal documents.
const legal = {
  'shipping-policy': {
    title: 'Shipping Policy',
    body: (
      <>
        <section className="bkc-legal">
        <header className="bkc-legal__head">
        <span className="bkc-eyebrow">Orders &amp; aftercare</span><h1>Shipping &amp; Delivery</h1>
        <p>Where we deliver, how long it takes and what it costs.</p>
        </header>
        <div className="bkc-legal__body">
        <p className="bkc-legal__date">Last updated: 3 November 2026</p>
        <div className="bkc-legal__sec"><h3>Where we deliver</h3>
        <p>We deliver across India. We do not ship outside India at the moment.</p></div>
        <div className="bkc-legal__sec"><h3>How long it takes</h3>
        <p>In-stock orders are usually delivered within 5-7 days of the order, depending on the delivery location.</p>
        <p>Pre-orders are dispatched within 10-12 days from the date of the pre-order.</p></div>
        <div className="bkc-legal__sec"><h3>What it costs</h3>
        <ul>
        <li>Shipping is free on all orders.</li>
        <li>Cash on Delivery orders carry a ₹50 convenience fee.</li>
        <li>Gift wrapping with a card costs ₹100, only if you choose it.</li>
        </ul></div>
        <div className="bkc-legal__sec"><h3>Tracking your order</h3>
        <p>You will receive order and tracking updates by email. If you need help finding your order, write to us with your order number.</p></div>
        <div className="bkc-legal__sec"><h3>Your delivery details</h3>
        <p>Please check your address, PIN code and phone number at checkout. The courier uses them to reach you.</p></div>
        <div className="bkc-legal__sec"><h3>If it arrives damaged</h3>
        <p>Tell us within 7 days of delivery, with photos of the Beaklet and its packaging. Our <Link to="/refund-and-returns/">Refund &amp; Returns</Link> policy explains what happens next.</p></div>
        <div className="bkc-legal__sec"><h3>Questions</h3>
        <p>Write to <a href="mailto:official@beaklet.com">official@beaklet.com</a> or call <a href="tel:+918652652512">+91 86526 52512</a>.</p></div>
        </div>
        </section>
      </>
    ),
  },
  'refund-and-returns': {
    title: 'Refund & Returns',
    body: (
      <>
        <section className="bkc-legal">
        <header className="bkc-legal__head">
        <span className="bkc-eyebrow">Orders &amp; aftercare</span><h1>Refund &amp; Returns</h1>
        <p>Something not quite right? Here&rsquo;s how to ask for a return, what is eligible and what happens next.</p>
        </header>
        <div className="bkc-legal__body">
        <p className="bkc-legal__date">Last updated: 30 November 2026</p>
        <div className="bkc-legal__sec"><h3>Cancelling an order</h3>
        <p>You can cancel an order until it has been shipped. Write to <a href="mailto:official@beaklet.com">official@beaklet.com</a> with your order number. Once an order has been dispatched, it can no longer be cancelled.</p>
        <p>If you paid online, a cancelled order is refunded in full to the payment method you used.</p></div>
        <div className="bkc-legal__sec"><h3>Returns</h3>
        <p>You can return your Beaklet within 48 hours of delivery, as long as the pen is unused and has not been inked. Fill in the <a href="#refund-form">return request form</a> below with your order number and the reason for the return. We review every request and reply with the next steps. We arrange the return pickup from your address and cover the return shipping cost, so you do not need to book a courier yourself.</p></div>
        <div className="bkc-legal__sec"><h3>Damaged, faulty or incorrect items</h3>
        <p>If your Beaklet arrives damaged, faulty or is not what you ordered, tell us within 7 days of delivery. Send your order number, a short description of the issue and clear photos of the Beaklet and its packaging. We will review the details and guide you through the next steps.</p></div>
        <div className="bkc-legal__sec"><h3>How refunds are paid</h3>
        <p>Once a cancellation or return is approved, we refund you to the payment method you used. A returned Beaklet is refunded once it reaches us and passes our quality check, and the money can take 3-5 working days to reach you. For Cash on Delivery orders, we refund by bank transfer or UPI to an account you share with us.</p></div>
        <div className="bkc-legal__sec"><h3>Warranty</h3>
        <p>Beaklets do not come with a warranty. If you run into any issue with your Beaklet, contact us and we will help resolve it.</p></div>
        <div className="bkc-legal__sec"><h3>Need help?</h3>
        <p>Write to <a href="mailto:official@beaklet.com">official@beaklet.com</a> or call <a href="tel:+918652652512">+91 86526 52512</a>.</p></div>
        </div>
        </section>
        <section className="bkc-refundform" id="refund-form">
        <div className="bkc-refundform__head">
        <h2>Tell us what happened.</h2>
        <p>Share your order details and the reason for your request. Photos are useful if the Beaklet or packaging arrived damaged.</p>
        </div>
        <div className="bkc-form bkc-form--panel">
        <ReturnForm />
        </div>
        </section>
      </>
    ),
  },
  'terms-and-conditions': {
    title: 'Terms and Conditions',
    body: (
      <>
        <section className="bkc-legal">
        <header className="bkc-legal__head">
        <h1>Terms and Conditions</h1>
        <p>The terms that apply when you use the Beaklet website and place an order with us. You&rsquo;ll find information about purchases, payment, delivery and support below.</p>
        </header>
        <div className="bkc-legal__body">
        <p className="bkc-legal__date">Last updated: 3 November 2026</p>
        <div className="bkc-legal__sec"><h3>About these terms</h3>
        <p>beaklet.com is run by Clotite Private Limited (GSTIN 27AAMCC6526C1ZP), registered at A-3804, Floor 38, T8 Lodha Altia, Wadala Truck Terminal Road, Antop Hill, Mumbai, Maharashtra 400037.</p>
        <p>These terms apply when you use beaklet.com or buy from it. By placing an order, you agree to them, together with our <Link to="/privacy-policy/">Privacy Policy</Link>, <Link to="/shipping-policy/">Shipping Policy</Link> and <Link to="/refund-and-returns/">Refund &amp; Returns</Link> policy.</p></div>
        <div className="bkc-legal__sec"><h3>Who can order</h3>
        <p>You need to be 18 or older to place an order, or order with the permission of a parent or guardian. We currently deliver within India only.</p></div>
        <div className="bkc-legal__sec"><h3>Our products</h3>
        <p>We take care to show every Beaklet as it is. Colours can look a little different from screen to screen, and the 3D views and illustrations on this website are a guide to the design.</p>
        <p>Some Beaklets are sold on pre-order. Pre-orders are dispatched within 10-12 days from the date of the pre-order.</p></div>
        <div className="bkc-legal__sec"><h3>Prices and charges</h3>
        <p>All prices are in Indian Rupees (₹). The amount you pay is the total shown at checkout before you place the order.</p>
        <ul>
        <li>Shipping is free on all orders.</li>
        <li>Cash on Delivery orders carry a ₹50 convenience fee.</li>
        <li>Gift wrapping with a card costs ₹100, only if you choose it.</li>
        </ul>
        <p>If a product is listed at a wrong price by mistake, we may cancel the order and refund you in full.</p></div>
        <div className="bkc-legal__sec"><h3>Orders</h3>
        <p>Your order is confirmed when you receive our order confirmation email. We may cancel an order if the product is no longer available or we cannot deliver to your address. If you have already paid, we refund the full amount.</p></div>
        <div className="bkc-legal__sec"><h3>Payment</h3>
        <p>You can pay online through Razorpay, using the payment methods shown at checkout, or choose Cash on Delivery. We do not see or store your card, UPI or bank details.</p></div>
        <div className="bkc-legal__sec"><h3>Delivery</h3>
        <p>Delivery areas, timelines and tracking are explained in our <Link to="/shipping-policy/">Shipping Policy</Link>.</p></div>
        <div className="bkc-legal__sec"><h3>Cancellations, returns and refunds</h3>
        <p>You can cancel an order until it has been shipped. Returns can be requested within 48 hours of delivery, for a pen that is unused and has not been inked. The full process is in our <Link to="/refund-and-returns/">Refund &amp; Returns</Link> policy.</p></div>
        <div className="bkc-legal__sec"><h3>Warranty</h3>
        <p>Beaklets do not come with a warranty. If you run into any issue with your Beaklet, contact us and we will help resolve it.</p></div>
        <div className="bkc-legal__sec"><h3>Using this website</h3>
        <p>Please do not misuse this website, try to access it without permission, or copy its content for commercial use. The text, photographs, illustrations, 3D models, designs, and the Beaklet name and logo belong to Beaklet and may not be used without our written permission.</p></div>
        <div className="bkc-legal__sec"><h3>Our responsibility</h3>
        <p>We are responsible for delivering what you ordered as described. We are not responsible for delays caused by events outside our control, such as courier disruptions, strikes or natural events. Where the law allows, our total responsibility for any order is limited to the amount you paid for it. Nothing in these terms takes away your rights as a consumer under Indian law.</p></div>
        <div className="bkc-legal__sec"><h3>Governing law</h3>
        <p>These terms are governed by the laws of India.</p></div>
        <div className="bkc-legal__sec"><h3>Changes to these terms</h3>
        <p>We may update these terms from time to time. The version on this page when you place an order applies to that order.</p></div>
        <div className="bkc-legal__sec"><h3>Contact</h3>
        <p>Write to <a href="mailto:official@beaklet.com">official@beaklet.com</a> or call <a href="tel:+918652652512">+91 86526 52512</a>.</p></div>
        </div>
        </section>
      </>
    ),
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    body: (
      <>
        <section className="bkc-legal">
        <header className="bkc-legal__head">
        <h1>Privacy Policy</h1>
        <p>This policy explains how Beaklet handles information when you browse, place an order, contact us or sign up for updates.</p>
        </header>
        <div className="bkc-legal__body">
        <p className="bkc-legal__date">Last updated: 3 November 2026</p>
        <div className="bkc-legal__sec"><h3>Who we are</h3>
        <p>Beaklet makes and sells fountain pens and writing accessories through beaklet.com. Beaklet is a brand of Clotite Private Limited (GSTIN 27AAMCC6526C1ZP), registered at A-3804, Floor 38, T8 Lodha Altia, Wadala Truck Terminal Road, Antop Hill, Mumbai, Maharashtra 400037. In this policy, “Beaklet”, “we” and “us” mean Clotite Private Limited. You can reach us at <a href="mailto:official@beaklet.com">official@beaklet.com</a> or <a href="tel:+918652652512">+91 86526 52512</a>.</p></div>
        <div className="bkc-legal__sec"><h3>What we collect</h3>
        <ul>
        <li>Order details: your name, email address, phone number, and billing and delivery address.</li>
        <li>Account details, if you create an account: your email address and login details.</li>
        <li>What you send us through the contact or return request forms, including any photos you share.</li>
        <li>Your email address, if you sign up for updates from us.</li>
        <li>Basic browsing data: your device and browser type, the pages you visit, and cookies (see below).</li>
        </ul>
        <p>We do not see or store your full card, UPI or bank account details. Online payments are handled by our payment partner, Razorpay.</p></div>
        <div className="bkc-legal__sec"><h3>How we use it</h3>
        <ul>
        <li>To process, pack, deliver and support your order, including order and tracking updates by email.</li>
        <li>To answer your questions and handle cancellation, return and refund requests.</li>
        <li>If you start checkout but do not finish, we may keep the email address and phone number you entered and send you a reminder about the items in your cart.</li>
        <li>To send you updates you signed up for. You can ask us to stop at any time.</li>
        <li>To keep the website working and secure, and to understand how it is used.</li>
        <li>To measure our ads on Facebook and Instagram.</li>
        <li>To meet our legal, tax and accounting obligations.</li>
        </ul></div>
        <div className="bkc-legal__sec"><h3>Who we share it with</h3>
        <p>We share only what each party needs to do its job:</p>
        <ul>
        <li>Courier partners, to deliver your order.</li>
        <li>Razorpay, to process online payments.</li>
        <li>The companies that host our website and email.</li>
        <li>Meta, through the Meta Pixel on this website, which records visits and actions such as adding a Beaklet to your cart.</li>
        <li>Government authorities, when the law requires it.</li>
        </ul>
        <p>We do not sell your personal data.</p></div>
        <div className="bkc-legal__sec"><h3>Cookies</h3>
        <p>We use cookies to keep your cart, checkout and login working. The Meta Pixel also sets cookies so we can see how our ads perform. You can block or delete cookies in your browser settings, but the cart and checkout need them to work.</p></div>
        <div className="bkc-legal__sec"><h3>How long we keep it</h3>
        <p>We keep order and payment records for as long as tax and accounting laws require. Everything else is kept only while we need it for the reason it was collected, and then deleted.</p></div>
        <div className="bkc-legal__sec"><h3>Your choices and rights</h3>
        <p>You can ask us to:</p>
        <ul>
        <li>tell you what personal data we hold about you</li>
        <li>correct or update it</li>
        <li>delete it, unless the law requires us to keep it</li>
        <li>stop sending you updates</li>
        </ul>
        <p>Write to <a href="mailto:official@beaklet.com">official@beaklet.com</a> from the email address linked to your order or account, so we can confirm it is you.</p></div>
        <div className="bkc-legal__sec"><h3>Keeping it safe</h3>
        <p>The whole website runs over a secure (HTTPS) connection, and only the people who handle your order can see your details. No system is completely secure, but we take reasonable care to protect your information.</p></div>
        <div className="bkc-legal__sec"><h3>Children</h3>
        <p>This website is meant for adults. If you are under 18, please shop with a parent or guardian.</p></div>
        <div className="bkc-legal__sec"><h3>Changes to this policy</h3>
        <p>We may update this policy from time to time. The date at the top shows when it last changed.</p></div>
        <div className="bkc-legal__sec"><h3>Grievance officer</h3>
        <p>If a complaint about your personal data or your order has not been settled, you can write to our grievance officer.</p>
        <p>Name: Saba<br />Email: <a href="mailto:support@beaklet.com">support@beaklet.com</a></p></div>
        <div className="bkc-legal__sec"><h3>Questions or complaints</h3>
        <p>For any question or complaint about your personal data, write to <a href="mailto:official@beaklet.com">official@beaklet.com</a> or call <a href="tel:+918652652512">+91 86526 52512</a>.</p></div>
        </div>
        </section>
      </>
    ),
  },
};

export default legal;
