// One small set of line icons, all drawn with the same stroke.
const PATHS = {
  home: 'M3 11l9-7 9 7M5 10v10h14V10',
  orders: 'M5 8h14l-1 12H6L5 8zM9 8a3 3 0 016 0',
  products: 'M4 20l1-5L16 4l4 4L9 19l-5 1zM13 7l4 4',
  messages: 'M4 5h16v12H9l-5 4V5z',
  customers: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  reviews: 'M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z',
  discounts: 'M6 18L18 6M8 9a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM16 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
  newsletter: 'M3 6h18v12H3zM3 7l9 7 9-7',
  carts: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z',
  security: 'M12 3l8 3v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3zM9 12l2 2 4-4',
  activity: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

export default function Icon({ name }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
