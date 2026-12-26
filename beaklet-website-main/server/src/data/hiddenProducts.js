// Products that exist in the WordPress dashboard but are not public there (saved as drafts, 24 Dec 2026).
// They are copied as drafts too: visible in the admin screen, invisible in the shop.
// Texts, prices and codes are exactly as in WooCommerce, including the lower price of Athens and Cartagena.

const UPLOADS = '/media/img/';
const city = (p) => ({
  type: 'pen',
  status: 'draft',
  comingSoon: true,
  pricePaise: 375300,
  category: 'City edition',
  weightGrams: 400,
  dimensionsCm: { l: 14, w: 24, h: 6 },
  nibs: [
    { code: 'EF', label: 'Extra fine' },
    { code: 'F', label: 'Fine' },
  ],
  ...p,
  images: { main: `${UPLOADS}beaklet-${p.key}-catalogue.jpg`, pdp: `${UPLOADS}beaklet-${p.key}-catalogue.jpg`, cover: `${UPLOADS}beaklet-${p.key}-catalogue.jpg`, map: `${UPLOADS}map-${p.key}-print.jpg`, ...p.images },
});

export const hiddenProducts = [
  city({
    wpId: 102, slug: 'beaklet-mumbai', sku: 'BK-MUM', key: 'mumbai', order: 4,
    name: 'Beaklet Mumbai Kaali Peeli', city: 'Mumbai Kaali Peeli',
    ink: '#F0A32E', inkForeground: '#17181c', cardCta: 'Explore Mumbai Kaali Peeli',
    tagline: 'Some stories flash past between a yellow roof, a red signal, and the rush of the next lane.',
    shortDescription: 'A flash of yellow. A gap in traffic. Gone already. Mumbai Kaali Peeli carries the city’s familiar black-and-yellow contrast into a Beaklet for catching the things that rarely stay long enough to be asked.',
    story: [
      'A taxi rounds the waterfront curve. Sunlight scatters across the water. By the time you look again, the picture has changed.',
      'Mumbai Kaali Peeli brings yellow and black together in a design drawn from the city’s taxis. The bright cap, dark barrel and beak-shaped clip give that passing flash somewhere to stay.',
      'Keep it close for a line overheard, a sketch made in transit, or the thought that arrived while you were on your way to something else.',
    ],
  }),
  city({
    wpId: 104, slug: 'beaklet-athens', sku: 'BK-ATH', key: 'athens', order: 5, pricePaise: 350000,
    name: 'Beaklet Athens', city: 'Athens',
    ink: '#8A6D1F', inkForeground: '#ffffff', cardCta: 'Explore Athens',
    tagline: 'Beside the sacred olive on the Acropolis, memory feels less preserved than still growing.',
    shortDescription: 'A worn step. An old mark. Something happened here. Athens brings pale stone and olive tones into a Beaklet inspired by the stories ordinary things carry. For memories worth returning to, and questions worth following.',
    story: [
      'Olive branches move above old stone. The light is new; the marks beneath it have been here a while. A place can hold more than one moment at once.',
      'Athens pairs a pale, stone-toned cap with an olive barrel and Beaklet’s beak-shaped clip. Its story begins with looking at familiar things a little more closely.',
      'Use it for a memory, a family story, a question in the margin. Sometimes the next idea starts with asking what came before.',
    ],
  }),
  city({
    wpId: 83, slug: 'beaklet-cartagena-edition', sku: 'BK-CTG', key: 'cartagena', order: 6, pricePaise: 350000,
    name: 'Beaklet Cartagena', city: 'Cartagena',
    ink: '#C77D9E', inkForeground: '#ffffff', cardCta: 'Explore Cartagena',
    tagline: 'Behind coral walls and flower-draped balconies, colour turns every corner into a worthwhile detour.',
    shortDescription: 'One colour catches your eye. Another changes the whole picture. Cartagena brings yellow, muted teal and red accents into a Beaklet for noticing unexpected combinations. A little reminder that the interesting part is sometimes where two things meet.',
    story: [
      'You set out to get somewhere. Then a colour makes you look up. Yellow walls. Flowers spilling from balconies. The walk has acquired a small detour.',
      'Cartagena brings a yellow cap, muted teal barrel and red details together in one lively combination. The beak-shaped clip becomes part of that conversation.',
      'For a note about what you found, a sketch of what you saw, or the idea that arrived because you took a different turn.',
    ],
    nibs: [
      { code: 'EF', label: 'Extra fine' }, { code: 'F', label: 'Fine' }, { code: 'M', label: 'Medium' },
      { code: 'B', label: 'Broad' }, { code: 'STI', label: 'STI' },
    ],
  }),
  city({
    wpId: 125, slug: 'beaklet-marrakech', sku: 'BK-MAR', key: 'marrakech', order: 7,
    name: 'Beaklet Marrakech', city: 'Marrakech',
    ink: '#C2622F', inkForeground: '#ffffff', cardCta: 'Explore Marrakech',
    tagline: 'In the maze of souks, tiled courtyards, and carved arches, one detail always leads to another.',
    shortDescription: 'A leaf repeats in a feather. A ripple becomes a line. Marrakech pairs warm terracotta and pale tones in a Beaklet inspired by the pleasure of spotting connections. Once you find the pattern, it tends to follow you.',
    story: [
      'Windows repeat. Steps climb. A shadow makes the same shape somewhere else. Soon, separate details begin to feel connected.',
      'Marrakech brings a warm terracotta cap and pale barrel together with a Hornbill-inspired clip. Its story is about noticing how small details can build something larger.',
      'A Beaklet for sketches, lists, recurring thoughts and the connections you would like to come back to.',
    ],
  }),
  city({
    wpId: 126, slug: 'beaklet-miami', sku: 'BK-MIA', key: 'miami', order: 8,
    name: 'Beaklet Miami', city: 'Miami',
    ink: '#2FB6BF', inkForeground: '#17181c', cardCta: 'Explore Miami',
    preOrder: { enabled: true, availableOn: new Date(1799971200 * 1000) },
    tagline: 'Between neon nights, ocean light, and the pulse of Ocean Drive, the moment never stands still.',
    shortDescription: 'A change of direction. A new angle. An idea already moving. Miami brings pink and aqua together in a Beaklet with an energetic point of view. For thoughts that tend to arrive halfway through doing something else.',
    story: [
      'A flamingo moves through aqua water. Ripples redraw the scene around it. Sometimes you find the story by following whatever moves next.',
      'Miami pairs a pink cap with an aqua barrel and contrasting details. The Beaklet clip carries the Hornbill into a brighter combination.',
      'Keep a little space for whatever comes next: a rough scene, a quick sketch, a sentence with the ending still missing. You can work that part out on the page.',
    ],
  }),
  city({
    // WooCommerce has no code for this one; BK-CTM is ours, because every product here needs a code.
    wpId: 105, slug: 'beaklet-cartagena-marina', sku: 'BK-CTM', key: 'marina', order: 9,
    name: 'Beaklet Cartagena Marina', city: 'Cartagena Marina',
    shortDescription: 'Part of the Beaklet city collection, Vol. 01.', story: [],
    weightGrams: undefined, dimensionsCm: undefined,
    images: { main: `${UPLOADS}pen-3d-marina-main.png`, pdp: `${UPLOADS}pen-3d-marina-main.png`, cover: `${UPLOADS}pen-3d-marina-nib.png`, map: `${UPLOADS}map-cartagena-print.jpg` },
  }),
  city({
    wpId: 162, slug: 'cartagena-edition-gift-box', sku: 'BK-CG-BOX', key: 'cartagena-gift', order: 10,
    name: 'Beaklet Cartagena', city: 'Cartagena (gift box edition)', shortDescription: '', story: [],
    images: { main: `${UPLOADS}pen-3d-cartagena-main-1006.png`, pdp: `${UPLOADS}pen-3d-cartagena-main-1006.png`, cover: `${UPLOADS}pen-3d-cartagena-main-1006.png`, map: undefined },
  }),
  {
    wpId: 160, slug: 'ink-cartridge-set', sku: 'BK-INK-SET', key: 'ink-set', order: 11,
    type: 'accessory', status: 'draft', comingSoon: false, pricePaise: 34900,
    name: 'Ink Cartridge Set', city: 'Ink Cartridge Set', category: 'Refills',
    shortDescription: 'Five cartridges, your city ink colour.',
    details: ['A set of five ink cartridges in your city edition colour, for refilling your Beaklet fountain pen.'],
    images: { main: `${UPLOADS}pen-3d-hornbill-nib.png`, pdp: `${UPLOADS}pen-3d-hornbill-nib.png`, cover: `${UPLOADS}pen-3d-hornbill-nib.png` },
  },
];
