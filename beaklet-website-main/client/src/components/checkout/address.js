// One address shape for checkout and account pages (see docs/API.md), with the same checks for both.

export const emptyAddress = (state = 'Maharashtra') => ({
  firstName: '', lastName: '', line1: '', line2: '', city: '', state, pincode: '', phone: '', country: 'IN',
});

// Same order as on screen, so the first problem found is the one nearest the top.
export const ADDRESS_FIELDS = ['firstName', 'lastName', 'line1', 'line2', 'city', 'state', 'pincode', 'phone'];

/** Trimmed copy holding only the fields the server expects. */
export const cleanAddress = (a) => ({
  ...Object.fromEntries(ADDRESS_FIELDS.map((f) => [f, String(a[f] || '').trim()])),
  pincode: String(a.pincode || '').replace(/\s/g, ''), // "400 037" is fine to type
  country: 'IN',
});

/** Take what is saved on the account without wiping anything the person has already typed. */
export function fillAddress(current, saved) {
  if (!saved?.line1) return current;
  const typed = ADDRESS_FIELDS.some((f) => f !== 'state' && current[f]);
  if (typed) return current;
  return { ...current, ...Object.fromEntries(ADDRESS_FIELDS.map((f) => [f, saved[f] || (f === 'state' ? current.state : '')])) };
}

/** Errors keyed like "shipping.city". Mirrors the server so people hear about mistakes without waiting. */
export function checkAddress(a, prefix) {
  const v = cleanAddress(a);
  const e = {};
  const need = (field, message) => {
    if (!v[field]) e[`${prefix}.${field}`] = message;
  };
  need('firstName', 'Please enter a first name');
  need('lastName', 'Please enter a last name');
  need('line1', 'Please enter an address');
  need('city', 'Please enter a city');
  need('state', 'Please select a state');
  if (!/^[1-9][0-9]{2}\s?[0-9]{3}$/.test(v.pincode)) e[`${prefix}.pincode`] = 'Please enter a 6-digit PIN code';
  if (!/^\+?[0-9][0-9 -]{9,14}$/.test(v.phone)) e[`${prefix}.phone`] = 'Please enter a valid phone number';
  return e;
}
