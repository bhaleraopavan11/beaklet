// Everything on a pen's page that is editorial and differs per edition.
// Commerce data (name, price, nibs, descriptions, story, 3D file) comes from the catalogue instead.
// Text is copied character for character from the old WordPress pages.

const img = (file) => `/media/img/${file}`;

// Same on all three pen pages.
export const BOX_CONTENTS =
  'Each box contains one Beaklet pen and an instruction booklet with guidance on setting up, using and caring for your pen.';

export const CRAFT = {
  eyebrow: 'Craftsmanship',
  background: img('rooftops-watercolor.jpg'),
  cards: [
    {
      title: 'The bird in the design',
      text: 'Our clip takes its shape from a Hornbill’s beak. A small detail that brings the story into the Beaklet.',
      paths: [
        'M16 7h.01',
        'M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20',
        'm20 7 2 .5-2 .5',
        'M10 18v3',
        'M14 17.75V21',
        'M7 18a6 6 0 0 0 3.84-10.61',
      ],
    },
    {
      title: 'The ink on the page',
      text: 'Ink travels through the feed to the nib, where the next line begins.',
      paths: ['M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z'],
    },
    {
      title: 'Room for another thought',
      text: 'The converter draws ink from a bottle so you can refill and keep writing.',
      paths: [
        'm2 22 1-1h3l9-9',
        'M3 21v-3l9-9',
        'm15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z',
      ],
    },
    {
      title: 'Checked before it leaves us',
      text: 'Every Beaklet is inspected, from the nib to the finish, before it leaves us.',
      paths: [
        'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z',
        'm9 12 2 2 4-4',
      ],
    },
  ],
};

export const FAQ = {
  pre: 'A little help',
  heading: 'Get to know your Beaklet.',
  items: [
    {
      q: 'How does a Beaklet write?',
      a: ['A Beaklet is a refillable writing instrument. Ink flows from the converter through the feed to the nib, then onto your page.'],
      open: true,
    },
    {
      q: 'Which nib should I choose?',
      a: [
        'Every Beaklet comes with a choice of two nib grades: Fine (F) and Extra Fine (EF). A finer nib makes a narrower line; a broader nib leaves a wider one. Your handwriting, paper and ink also affect how the line looks.',
        'If you are unsure, tell us how you like to write. We will help you understand the available options.',
      ],
    },
    {
      q: 'What ink should I use?',
      a: [
        'Use ink made for refillable writing instruments with a nib and feed. Other inks can clog the feed and interrupt the flow.',
        'When changing ink colours, clean the Beaklet first so the old ink does not mix with the new one.',
      ],
    },
    {
      q: 'Can I use cartridges?',
      a: [
        'Please check the compatible cartridge format listed for your edition. Cartridges and converters need to fit the Beaklet correctly. If you are unsure, ask us before choosing a refill.',
      ],
    },
  ],
  still: 'Still have a question? We’re here to help.',
  cta: 'Ask us',
};

export const NIB_HELP = {
  intro: 'Not sure which nib to choose? Tell us how you like to write. We can help you find a starting point.',
  ask: 'Ask about nibs',
  question: 'How do you usually write?',
  options: [
    { nib: 'EF', title: 'Small and neat.', text: 'Notes, planners, margins. A thinner line keeps small letters open.' },
    { nib: 'F', title: 'Everyday hand.', text: 'Letters, journals, signatures. A slightly broader, smoother line.' },
  ],
};

export const EDITIONS = {
  hornbill: {
    pageInk: '#2C45C4',
    eyebrow: 'The Hornbill',
    echo: 'HORNBILL',
    stageImage: img('hornbill-blueprint-card.png'),
    alt: 'Beaklet The Hornbill writing instrument, capped and uncapped, with an ivory cap, black barrel and yellow beak-shaped clip.',
    gallery: [
      { full: img('pen-v5-hornbill-pdp-1130-1024x1024.jpg'), zoom: img('pen-v5-hornbill-pdp-1130.jpg'), thumb: img('pen-v5-hornbill-pdp-1130-768x768.jpg') },
      { full: img('map-hornbill-print-1024x613.jpg'), zoom: img('map-hornbill-print.jpg'), thumb: img('map-hornbill-print-1024x613.jpg') },
    ],
    ink: {
      city: 'The Hornbill',
      swatches: ['#2C45C4', '#17181C', '#3FB9A5', '#DFA14A'],
      prompt: 'What made you curious today?',
    },
    culture: {
      soundWord: 'forest', // "Hover the map to hear the forest"
      heading: 'Before the colours, there was curiosity.',
      paragraphs: [
        'Our young Hornbill begins with a tree he knows and a world he doesn’t. Then he looks a little further. A branch becomes a sky. A sky opens into a valley. The world keeps going.',
        'We liked that as a beginning for Beaklet. The moment you notice something, you have somewhere for a thought to go.',
      ],
      map: img('map-hornbill-print-1536x919.jpg'),
      mapAlt: 'Hand-drawn map of The Hornbill',
      zones: [
        { zone: 'forest', style: { left: '3%', top: '5%', width: '94%', height: '90%' } },
        { zone: 'flight', style: { left: '40%', top: '18%', width: '42%', height: '42%' } },
      ],
      spots: [
        { title: 'The great hornbill', text: 'Dandeli’s forests in Karnataka are famous for hornbills. Four species live here.', x: '27%', y: '56%', d: '0s', mod: '' },
        { title: 'In flight', text: 'Their wingbeats are so loud you hear the bird before you see it, a whoosh through the canopy.', x: '62%', y: '40%', d: '0.45s', mod: '' },
      ],
    },
  },

  kyoto: {
    pageInk: '#d48fa6',
    eyebrow: 'City edition',
    echo: 'KYOTO',
    stageImage: img('sketch-kyoto-card.png'),
    alt: 'Beaklet Kyoto writing instrument, capped and uncapped, with a pinkish white cap, dark barrel and soft pink end details.',
    gallery: [
      { full: img('pen-v5-kyoto-pdp-1130-1024x1024.jpg'), zoom: img('pen-v5-kyoto-pdp-1130.jpg'), thumb: img('pen-v5-kyoto-pdp-1130-768x768.jpg') },
      { full: img('map-kyoto-print-1024x613.jpg'), zoom: img('map-kyoto-print.jpg'), thumb: img('map-kyoto-print-1024x613.jpg') },
    ],
    ink: {
      city: 'Kyoto',
      swatches: ['#D48FA6', '#8A3F52', '#3F6B57', '#2C45C4'],
      prompt: 'What changed while you were paying attention?',
    },
    culture: {
      heading: 'She had been sitting there for a while.',
      paragraphs: [
        'The painter from Kyoto barely moves. To the Hornbill watching her in Dandeli, this seems suspicious.',
        'She waits through leaves, mist and what appears to be more nothing. Then the light shifts. She makes one brushstroke.',
        'The Hornbill begins to understand. Looking closely sometimes means staying where you are.',
      ],
      map: img('map-kyoto-print-1536x919.jpg'),
      mapAlt: 'Hand-drawn map of Kyoto',
      zones: [
        { zone: 'wind', style: { left: '5%', top: '12%', width: '33%', height: '33%' } },
        { zone: 'gong', style: { left: '38%', top: '30%', width: '22%', height: '28%' } },
        { zone: 'templewater', style: { left: '60%', top: '12%', width: '35%', height: '33%' } },
        { zone: 'bamboo', style: { left: '5%', top: '45%', width: '15%', height: '47%' } },
        { zone: 'breeze', style: { left: '50%', top: '58%', width: '22%', height: '34%' } },
        { zone: 'street', style: { left: '72%', top: '45%', width: '23%', height: '47%' } },
      ],
      spots: [
        { title: 'The old city grid', text: 'Kyoto was laid out in 794 as a chessboard of streets, and the centre still follows it.', x: '27%', y: '22%', d: '0s', mod: 'below' },
        { title: 'Fushimi Inari', text: 'Thousands of vermilion torii gates climb Mount Inari, each one given by a family or a business.', x: '48%', y: '42%', d: '0.45s', mod: '' },
        { title: 'Kiyomizu-dera', text: 'A wooden stage on the hillside, held up on tall pillars and built without a single nail.', x: '73%', y: '31%', d: '0.9s', mod: 'below' },
        { title: 'Arashiyama', text: 'Paths through tall bamboo on the west edge of the city, where the stalks creak in the wind.', x: '11%', y: '66%', d: '1.35s', mod: 'l' },
        { title: 'Gion', text: 'Wooden teahouses and paper lanterns. Maiko still walk these streets to their evening appointments.', x: '66%', y: '64%', d: '1.8s', mod: '' },
        { title: 'Gion Matsuri', text: 'Every July, tall wooden floats are pulled through central Kyoto for one of Japan’s best known festivals.', x: '85%', y: '70%', d: '2.25s', mod: 'r' },
      ],
    },
  },

  santorini: {
    pageInk: '#2A66C4',
    eyebrow: 'Special edition',
    echo: 'SANTORINI',
    stageImage: img('cover-santorini-1024x614.jpg'),
    alt: 'Beaklet Santorini writing instrument, capped and uncapped, turquoise fading to white.',
    gallery: [
      { full: img('pen-v5-santorini-pdp-1130-1024x1024.jpg'), zoom: img('pen-v5-santorini-pdp-1130.jpg'), thumb: img('pen-v5-santorini-pdp-1130-768x768.jpg') },
      { full: img('map-santorini-print-1024x613.jpg'), zoom: img('map-santorini-print.jpg'), thumb: img('map-santorini-print-1024x613.jpg') },
    ],
    ink: {
      city: 'Santorini',
      swatches: ['#2A66C4', '#3FB9A5', '#17181C', '#8A5A3C'],
      prompt: 'What could begin with a single line?',
    },
    culture: {
      heading: 'A few lines became a place.',
      paragraphs: [
        'In our Hornbill’s story, an architect from Santorini visits Dandeli and watches a few lines become a place people could gather.',
        'Santorini’s lesson is about form: giving what you noticed a shape someone else can understand.',
      ],
      map: img('map-santorini-print-1536x919.jpg'),
      mapAlt: 'Hand-drawn map of Santorini',
      zones: [
        { zone: 'caldera', style: { left: '5%', top: '22%', width: '25%', height: '50%' } },
        { zone: 'volcanic', style: { left: '30%', top: '33%', width: '34%', height: '34%' } },
        { zone: 'breeze', style: { left: '66%', top: '14%', width: '30%', height: '42%' } },
        { zone: 'ruins', style: { left: '66%', top: '57%', width: '30%', height: '18%' } },
        { zone: 'fortress', style: { left: '50%', top: '75%', width: '28%', height: '17%' } },
      ],
      spots: [
        { title: 'The caldera', text: 'An eruption about 3,600 years ago emptied the centre of the island. The sea poured in, ringed by cliffs about 300 metres high.', x: '18%', y: '46%', d: '0s', mod: 'l' },
        { title: 'Nea Kameni', text: 'The dark island in the middle began rising from the sea in 1707. Its last eruption was in 1950.', x: '47%', y: '48%', d: '0.45s', mod: '' },
        { title: 'The cliff-top villages', text: 'Fira and Oia sit on the caldera rim. Cave houses are dug into the volcanic rock and washed white, with blue domed churches between them.', x: '79%', y: '30%', d: '0.9s', mod: 'below' },
        { title: 'Akrotiri', text: 'A Bronze Age town buried in ash by the same eruption. Digging began in 1967 and found streets, houses and painted walls.', x: '78%', y: '65%', d: '1.35s', mod: '' },
        { title: 'Basket vines', text: 'Vines are woven into low baskets on the ground, so the grapes shelter from the strong island wind.', x: '64%', y: '82%', d: '1.8s', mod: '' },
      ],
    },
  },
};
