import BackLink from '../components/layout/BackLink.jsx';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { useReveals } from '../hooks/useReveals.js';

const SOON = [
  { src: '/media/img/cover-mumbai-768x461.jpg', soon: true },
  { src: '/media/img/kyoto-lid-1130-768x461.jpg', soon: false },
  { src: '/media/img/cover-athens-768x461.jpg', soon: true },
  { src: '/media/img/cover-marrakech-768x461.jpg', soon: true },
];

export default function About() {
  const ref = useRef(null);
  usePageTitle('About');
  useBodyClass('bk-kind-about');
  useReveals(ref);

  return (
    <main ref={ref} className="bkc">
      <BackLink />
      <section className="bkc-hero bkc-hero--dark" style={{ '--bk-hero-art': "url('/media/img/hornbill-lid-1130.jpg')" }}>
        <p className="bkc-eyebrow">About Beaklet</p>
        <h1 className="bkc-hero__h">We make  the world<br /> write again.</h1>
        <p className="bkc-hero__sub">We make writing instruments around the things that make people curious. A place. A colour. A detail that follows you home. Sometimes, that is all a thought needs to begin.</p>
      </section>

      <section className="bkc-split">
        <div className="bkc-split__l">
          <h2>We looked at a nib.<br />Found a bird.</h2>
          <figure className="bkc-split__fig"><img src="/media/img/Cobalt-Bird-Emblem-in-White-Oval-768x455.png" alt="The Beaklet logo on Beaklet blue" loading="lazy" decoding="async" width="768" height="461" /></figure>
        </div>
        <div className="bkc-split__r">
          <p>It started with a small resemblance. A bird’s beak and the nib of a writing instrument. Both sharp, deliberate little things. Once we noticed it, we kept seeing it.</p>
          <p>Then we started thinking about everything a writing instrument has carried. Poems, letters, maps, names, sketches. Half-formed ideas that became something. Half-formed ideas that remained half-formed.</p>
          <p>There was room for all of it.</p>
          <p>We wanted to make that first moment of writing feel inviting again. So we built Beaklet around stories from cities, culture, colours and the odd little details people walk past.</p>
          <p>A Beaklet could carry a story before you had written a word. What happened after that would be up to you.</p>
        </div>
      </section>

      <section className="bkc-split">
        <div className="bkc-split__l">
          <h2>The world came to him first.</h2>
          <div className="bkc-split__grid">
            {SOON.map((item) => (
              item.soon ? (
                <span className="bkc-soon" key={item.src}>
                  <img src={item.src} alt="Coming soon" loading="lazy" decoding="async" width="768" height="461" /><b>Coming soon</b>
                </span>
              ) : (
                <img key={item.src} src={item.src} alt="Beaklet Kyoto box cover" loading="lazy" decoding="async" width="768" height="461" />
              )
            ))}
          </div>
        </div>
        <div className="bkc-split__r">
          <p>We gave that curiosity a character.</p>
          <p>A young Hornbill in the Sahyadris. A familiar tree. A small patch of sky. A beak with most of its story still ahead of it.</p>
          <p>Then people began arriving in the forest around Dandeli. He started watching them.</p>
          <p>A photographer kept chasing moments. A painter from Kyoto sat still long enough for a moment to find her. A historian saw a past inside a rock. The Hornbill had been using it as a seat.</p>
          <p>A textile designer found patterns. A filmmaker followed movement. An architect from Santorini watched a few lines become a place people could gather.</p>
          <p>They were all looking at the same forest. Somehow, they kept finding different things.</p>
          <p>Each encounter left a little colour on the Hornbill’s beak. By the time they gathered at the festival in Dandeli, he carried a trace of every perspective. The people had begun learning from one another, too.</p>
          <p>When they left, he looked beyond the forest.</p>
          <p>Maybe it was time he saw their world.</p>
        </div>
      </section>

      <section className="bkc-final">
        <h2>Then there’s<br />what you notice.</h2>
        <p>Your Beaklet begins with one of our stories. Then it finds its way into yours.</p>
        <p>A name in the margin. A sketch made while waiting. A line you wanted to remember. Over time, the Beaklet picks up the occasional mark and the page picks up a little of you.</p>
        <p>That feels like a good life for a Beaklet.</p>
        <Link className="bkc-btn" to="/shop/">Find your Beaklet</Link>
      </section>
    </main>
  );
}
