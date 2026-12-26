// The coupons on the live shop (24 Dec 2026). Added by `npm run seed` only if missing; admin edits are kept.
export const coupons = [
  { code: 'BEAKLET10', percent: 10, active: true, perCustomer: 1, description: '10% off, once per customer' },
  { code: 'DOUL15', percent: 15, active: true, perCustomer: 1, group: 'DOUL', description: '15% off, once per customer' },
  // No longer exists on the live site. Kept switched off so old orders that used it still make sense.
  { code: 'DOUL10', percent: 10, active: false, perCustomer: 1, group: 'DOUL', description: 'Old code, replaced by DOUL15' },
];
