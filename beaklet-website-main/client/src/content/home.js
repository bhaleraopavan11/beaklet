// Fixed editorial copy for the home page. Product names, prices and links to pens
// that come from the catalogue are read from useShop() instead.

// The three hero films. `clean` is the colour the hero wears behind the text on phones.
export const HERO_SCENES = [
  { key: 'hornbill', name: 'The Hornbill', slug: 'beaklet-hornbill', href: '/product/beaklet-hornbill/', ink: '#2C45C4', clean: '#112620', cta: 'Meet The Hornbill', sub: 'Every journey begins with the one strange sight you can’t ignore.' },
  { key: 'kyoto', name: 'Kyoto', slug: 'beaklet-kyoto', href: '/product/beaklet-kyoto/', ink: '#E3B3C0', clean: '#302033', cta: 'Explore Kyoto', sub: 'In the pause between temple steps, paper screens, and turning leaves, small details begin to speak.' },
  { key: 'santorini', name: 'Santorini', slug: 'beaklet-santorini', href: '/product/beaklet-santorini/', ink: '#2A66C4', clean: '#102953', cta: 'Explore Santorini', sub: 'For the thought beginning to take shape.' },
];

export const HERO_LINE = 'We make the world write again.';
export const HERO_LEDE = 'Beaklets are writing instruments inspired by cities, culture and the little things that give you something to say. ';

export const CITY_PANELS = [
  { n: '01', href: '/product/beaklet-hornbill/', img: '/media/img/hornbill-lid-1130-1024x614.jpg', alt: 'The Hornbill', title: 'The Hornbill', cta: 'FOLLOW THE SIGHTING →' },
  { n: '02', href: '/product/beaklet-kyoto/', img: '/media/img/kyoto-lid-1130-1024x614.jpg', alt: 'Kyoto', title: 'Kyoto', cta: 'ENTER THE QUIET →' },
  { n: '03', href: '/product/beaklet-santorini/', img: '/media/img/santorini-lid-1130-1024x614.jpg', alt: 'Santorini', title: 'Santorini', cta: 'FOLLOW THE SHADOW →' },
  { n: '04', soon: true, img: '/media/img/cover-athens-1024x614.jpg', cta: 'SEE ALL COMING SOON →' },
  // shown and hidden by the button on panel 04
  { n: '05', soon: true, more: true, img: '/media/img/cover-mumbai-1024x614.jpg' },
  { n: '06', soon: true, more: true, img: '/media/img/cover-cartagena-1024x614.jpg' },
  { n: '07', soon: true, more: true, img: '/media/img/cover-marrakech-1024x614.jpg' },
  { n: '08', soon: true, more: true, img: '/media/img/cover-miami-1024x614.jpg' },
];

export const NOTIFY_OK = 'Thank you. We will write to you when the next Beaklet is ready.';
export const NOTIFY_ERR = 'That did not go through. Please write to official@beaklet.com.';

// Left and right columns around the pen. The order matters: it matches the six close-up camera views.
export const SPEC_LEFT = [
  { h: 'The beak clip', p: 'Inspired by the unique shape of a Hornbill’s beak.' },
  { h: 'The nib', p: 'The place where ideas take shape.' },
  { h: 'The feed', p: 'Guides ink from the converter to the nib.' },
];
export const SPEC_RIGHT = [
  { h: 'The barrel', p: 'The body of your Beaklet. A little of the world, along for the ride.' },
  { h: 'The grip section', p: 'Where your fingers meet the pen.' },
  { h: 'The cap', p: 'Protects the nib when not in use and keeps it ready for the next page.' },
];

// Camera close-ups for the six parts (pen lies along z: barrel end -0.071m, nib tip +0.071m).
export const PEN_VIEWS = [
  { target: '0.005m 0.011m 0.118m', orbit: '55deg 55deg 0.13m' }, // beak clip
  { target: '0m 0.003m 0.055m', orbit: '75deg 45deg 0.085m' }, // nib
  { target: '0m 0m 0.055m', orbit: '-70deg 110deg 0.085m' }, // feed
  { target: '0m 0m -0.03m', orbit: '110deg 72deg 0.17m' }, // barrel
  { target: '0m 0m 0.036m', orbit: '75deg 70deg 0.1m' }, // grip section
  { target: '0.003m 0.002m 0.113m', orbit: '35deg 68deg 0.16m' }, // cap
];
export const PEN_HOME = { target: 'auto auto auto', orbit: '65deg 76deg 0.3m' };

// World map: positions are in the map's own 198 x 100 drawing space.
export const MAP_ORIGIN = { x: 141.5, y: 48.5 };
export const MAP_ARCS = [
  'M141.5,48.5 Q160.5,29.93 179.5,38.11',
  'M141.5,48.5 Q127,29.18 112.5,36.37',
  'M141.5,48.5 Q127.85,30.997 114.2,38',
  'M141.5,48.5 Q117.75,31.475 94,40.7',
  'M141.5,48.5 Q98,34.93 54.5,53.69',
  'M141.5,48.5 Q96.75,30.325 52,44.17',
];
export const MAP_CITIES = [
  { key: 'mumbai', soon: true, cx: 141.5, cy: 48.5, color: '#E8A33D', tx: 141.5, ty: 54.5, left: '71.46%', top: '48.5%' },
  { key: 'kyoto', cx: 179.5, cy: 38.11, color: '#D48FA6', href: '/product/beaklet-kyoto/', label: 'Meet Kyoto', text: 'KYOTO', tx: 179.5, ty: 44.11, pen: '/media/img/pen-v5-kyoto-main-1130.png', penX: 174, penY: 23.21, left: '90.66%', top: '38.11%', blurb: 'Stays with a falling petal.', name: 'Kyoto', cardEnd: true },
  { key: 'athens', soon: true, up: true, cx: 112.5, cy: 36.37, color: '#C9A24B', tx: 109.3, ty: 32.97, left: '56.82%', top: '36.37%' },
  { key: 'santorini', cx: 114.2, cy: 38, color: '#2A66C4', href: '/product/beaklet-santorini/', label: 'Meet Santorini', text: 'SANTORINI', tx: 119, ty: 44.2, pen: '/media/img/pen-v5-santorini-main-1130.png', penX: 108.7, penY: 23.1, left: '57.68%', top: '38%', blurb: 'Joins blue domes to white steps.', name: 'Santorini' },
  { key: 'marrakech', soon: true, cx: 94, cy: 40.7, color: '#C2622F', tx: 92, ty: 51.2, left: '47.47%', top: '40.7%' },
  { key: 'cartagena', soon: true, cx: 54.5, cy: 53.69, color: '#DF5549', tx: 54.5, ty: 59.69, left: '27.53%', top: '53.69%' },
  { key: 'miami', soon: true, up: true, cx: 52, cy: 44.17, color: '#2FB6BF', tx: 52, ty: 40.77, left: '26.26%', top: '44.17%' },
];

export const FINAL_SHELF = [
  '/media/img/pen-v5-kyoto-main-1130-768x1075.png',
  '/media/img/pen-v5-hornbill-main-1130-768x1075.png',
  '/media/img/pen-v5-santorini-main-1130-768x1075.png',
];
