import { useRef } from 'react';
import '../styles/pages/home.css';
import { useBodyClass } from '../hooks/useBodyClass.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useReveals } from '../hooks/useReveals.js';
import { useHomeNoWidows } from '../hooks/useHomeNoWidows.js';
import Hero from '../components/home/Hero.jsx';
import Cities from '../components/home/Cities.jsx';
import Explore from '../components/home/Explore.jsx';
import Special from '../components/home/Special.jsx';
import Quote from '../components/home/Quote.jsx';
import Story from '../components/home/Story.jsx';
import Gift from '../components/home/Gift.jsx';
import Final from '../components/home/Final.jsx';

export default function Home() {
  const root = useRef(null);
  useBodyClass('home bk-kind-home bk-hashero');
  usePageTitle('');
  useReveals(root, []);
  useHomeNoWidows(root);

  return (
    <main className="bkh e-con-full e-flex e-con e-parent" ref={root}>
      <Hero />
      <span id="bkw-collection" />
      <Cities />
      <Explore />
      <Special />
      <Quote />
      <Story />
      <Gift />
      <Final />
    </main>
  );
}
