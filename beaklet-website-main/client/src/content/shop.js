// Words and options for the Shop and Wishlist pages. Copied character for character from the old site.
// (\u00A0 is the non-breaking space the old page had after "be" and "your".)

export const SHOP_INTRO = {
  title: 'Something here might be\u00A0yours.',
  text: 'A familiar colour. An unfamiliar place. A story that feels oddly close. Start with the one that caught your\u00A0eye.',
};

export const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'az', label: 'Name: A to Z' },
  { value: 'avail', label: 'Availability' },
];

// The filter panel. "field" says which card attribute the checkbox looks at.
export const FILTER_SECTIONS = [
  { field: 'avail', title: 'Availability', options: [{ value: 'stock', label: 'Available' }] },
  {
    field: 'coll',
    title: 'Edition',
    options: [
      { value: 'city', label: 'City edition' },
      { value: 'flagship', label: 'The Hornbill' },
    ],
  },
];

export const SHOP_EMPTY = 'No Beaklets match this combination. Clear a filter and have another look.';

// What each card says about itself, for the filters.
export const collOf = (pen) => (pen.key === 'hornbill' ? 'flagship' : 'city');
export const availOf = (pen) => (pen.inStock ? 'stock' : 'soon');

export const MAX_COMPARE = 3;

export const WISHLIST = {
  eyebrow: 'Your wishlist',
  title: 'Something to come back to.',
  emptyText: 'Save a Beaklet here when it catches your eye.',
  emptyButton: 'Explore Beaklets',
  // the postcard fan is topped up with the launch three so it is never bare
  fanFill: ['beaklet-hornbill', 'beaklet-kyoto', 'beaklet-santorini'],
};

export const savedLine = (n) => (n ? n + (n === 1 ? ' Beaklet saved' : ' Beaklets saved') : '');
export const beakletsLine = (n) => n + ' Beaklet' + (n === 1 ? '' : 's');
