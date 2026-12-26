// Small, pure conversions from WooCommerce's formats to ours.

/**
 * WooCommerce sends money as text ("3753.00", sometimes with more decimals). Going through a float
 * can lose a paisa (1.005 * 100 = 100.49999…), so the digits are read directly.
 */
export function toPaise(value) {
  const match = /^\s*(-)?(\d+)(?:\.(\d*))?\s*$/.exec(String(value ?? '0') || '0');
  if (!match) throw new Error('An amount is not a number.');
  const [, minus, rupees, decimals = ''] = match;
  const digits = `${decimals}000`;
  const paise = Number(rupees) * 100 + Number(digits.slice(0, 2)) + (Number(digits[2]) >= 5 ? 1 : 0);
  return minus ? -paise : paise;
}

/** Add up several Woo amounts without ever adding rupee floats together. */
export const sumPaise = (...values) => values.reduce((total, v) => total + toPaise(v), 0);

// The *_gmt fields carry no time zone mark; without the "Z" they would be read as local time.
export const toDate = (gmt) => (gmt ? new Date(/(Z|[+-]\d\d:?\d\d)$/.test(gmt) ? gmt : `${gmt}Z`) : undefined);

export const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);
export const cleanEmail = (value) => {
  const email = clean(value).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
};

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…' };
/** Reviews arrive as HTML; we store plain text. */
export const plainText = (html) =>
  String(html ?? '')
    .replace(/<br\s*\/?>|<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code) => {
      if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? whole;
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// WooCommerce stores Indian states as two-letter codes; we store the full name (client/src/content/indianStates.js).
const STATES = {
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar',
  CH: 'Chandigarh', CT: 'Chhattisgarh', CG: 'Chhattisgarh', DN: 'Dadra and Nagar Haveli and Daman and Diu',
  DD: 'Dadra and Nagar Haveli and Daman and Diu', DH: 'Dadra and Nagar Haveli and Daman and Diu', DL: 'Delhi',
  GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana', HP: 'Himachal Pradesh', JK: 'Jammu and Kashmir', JH: 'Jharkhand',
  KA: 'Karnataka', KL: 'Kerala', LA: 'Ladakh', LD: 'Lakshadweep', MP: 'Madhya Pradesh', MH: 'Maharashtra',
  MN: 'Manipur', ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OR: 'Odisha', OD: 'Odisha', PY: 'Puducherry',
  PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu', TS: 'Telangana', TG: 'Telangana', TR: 'Tripura',
  UP: 'Uttar Pradesh', UK: 'Uttarakhand', UT: 'Uttarakhand', WB: 'West Bengal',
};
export const stateName = (value) => STATES[clean(value).toUpperCase()] || clean(value);

/** A Woo billing/shipping block in our shape, or null when it was left empty. */
export function toAddress(a = {}, fallbackPhone = '') {
  if (!clean(a.address_1) && !clean(a.city) && !clean(a.postcode)) return null;
  return {
    firstName: clean(a.first_name, 80),
    lastName: clean(a.last_name, 80),
    line1: clean(a.address_1),
    line2: clean(a.address_2),
    city: clean(a.city, 80),
    state: stateName(a.state),
    pincode: clean(a.postcode, 20),
    phone: clean(a.phone || fallbackPhone, 40),
    country: clean(a.country, 2).toUpperCase() || 'IN',
  };
}
