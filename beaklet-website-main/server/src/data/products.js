// The catalogue, as it stood on beaklet.com when the site moved off WooCommerce.
// `npm run seed` writes this into MongoDB. After that, MongoDB is the source of truth.

const nibs = [
  { code: 'EF', label: 'Extra fine' },
  { code: 'F', label: 'Fine' },
];
const refill =
  'A Beaklet is a refillable writing instrument. Ink flows from the converter through the feed to the nib, then onto your page.';
const origin = 'Country of origin: United Kingdom';

const pen = (p) => ({
  type: 'pen',
  status: 'published',
  pricePaise: 375300, // ₹3,753 including GST
  nibs,
  model3d: `/media/models/pen-v5-${p.key}.glb`,
  ...p,
  images: {
    main: `/media/img/pen-v5-${p.key}-main-1130.png`,
    pdp: `/media/img/pen-v5-${p.key}-pdp-1130.jpg`,
    map: `/media/img/map-${p.key}-print.jpg`,
    ...p.images,
  },
});

export const products = [
  pen({
    slug: 'beaklet-hornbill',
    sku: 'BK-HBL',
    key: 'hornbill',
    order: 1,
    name: 'Beaklet The Hornbill',
    city: 'The Hornbill',
    category: 'The Hornbill',
    ink: '#2C45C4',
    tagline: 'Every journey begins with the one strange sight you can’t ignore.',
    shortDescription:
      'A small resemblance started a much larger thought. The Hornbill brings the bird into the Beaklet, with an ivory, black and yellow palette and a beak-inspired clip. For the everyday things that make you wonder.',
    details: ['Ivory, black and yellow. A beak-shaped clip. The bird, carried into the everyday.', refill, origin],
    story: [
      'You can see it in the clip, in the contrast of the colours, and in the curiosity that began Beaklet.',
      'The Hornbill pairs an ivory cap with a dark barrel and bright yellow details. It is a Beaklet for notes, sketches and thoughts that arrive before you have worked out what to do with them.',
      'A good place to begin is whatever caught your attention.',
    ],
    images: { cover: '/media/img/hornbill-brand-1130-768x461.png' },
  }),
  pen({
    slug: 'beaklet-kyoto',
    sku: 'BK-KYO',
    key: 'kyoto',
    order: 2,
    name: 'Beaklet Kyoto',
    city: 'Kyoto',
    category: 'City edition',
    ink: '#E3B3C0',
    tagline: 'In the pause between temple steps, paper screens, and turning leaves, small details begin to speak.',
    shortDescription:
      'Some things become interesting when you stay a little longer. Kyoto brings soft pink, pinkish white and dark tones into a Beaklet inspired by patient observation. A small invitation to give the next thought some room.',
    details: ['Soft pink details, a pinkish white cap and a dark barrel. A quiet combination with something to say.', refill, origin],
    story: [
      'Pink petals fall across pale stone steps. The shadows of branches shift a little. At first, it looks as though nothing is happening. Then you notice what changed.',
      'Kyoto carries that quieter attention in its soft pink details, ivory cap and dark barrel. The Hornbill-inspired clip completes the design.',
      'For a page written slowly, a small sketch, or a thought that needed a few minutes before it knew what it wanted to say.',
    ],
    images: { cover: '/media/img/kyoto-lid-1130-768x461.jpg' },
  }),
  pen({
    slug: 'beaklet-santorini',
    sku: 'BK-SAN',
    key: 'santorini',
    order: 3,
    name: 'Beaklet Santorini',
    city: 'Santorini',
    category: 'Special edition',
    ink: '#2A66C4',
    tagline: 'For the thought beginning to take shape.',
    shortDescription:
      'Blue domes. White steps. A shadow joins the two. This Beaklet is for giving a half-formed thought its first line, and seeing what takes shape.',
    details: ['A curve. A line. An idea taking shape.', refill, origin],
    story: [
      'White buildings and blue domes look out over blue water. Stairs climb between them, and sharp shadows turn the hillside into lines.',
      'A few lines, placed with care, can become a place people gather. Santorini brings that idea into a Beaklet, with the Hornbill-inspired clip to complete it.',
      'For the thought beginning to take shape. Give it a first line and see where it goes.',
    ],
    images: { cover: '/media/img/santorini-lid-1130-768x461.jpg' },
  }),
  {
    slug: 'gift-box',
    sku: 'BK-GIFT-BOX',
    key: 'giftbox',
    type: 'giftbox',
    status: 'published',
    order: 10,
    name: 'Build Your Gift Box',
    city: 'Gift box',
    pricePaise: 0, // the box is priced by the pens chosen for it
    nibs: [],
    images: { main: '/media/img/giftbox-box-1130.png', pdp: '/media/img/giftbox-box-1130.png' },
  },
];
