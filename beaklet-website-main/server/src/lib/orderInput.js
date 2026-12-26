// Turn the checkout form into clean strings. Nothing from the request reaches the database without passing here.
import { HttpError, isEmail, str } from './http.js';
import { hasLink } from './links.js';

// Keep in step with client/src/content/indianStates.js (the server is deployed without the client sources).
export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
];

/** 10 to 17 characters of digits, spaces and hyphens, with at least 10 digits. */
export const isPhone = (value, max = 17) => new RegExp(`^\\+?[0-9 -]{10,${max}}$`).test(value) && value.replace(/\D/g, '').length >= 10;

function address(input, prefix, problems) {
  const a = input && typeof input === 'object' ? input : {};
  const out = {
    firstName: str(a.firstName, 60),
    lastName: str(a.lastName, 60),
    line1: str(a.line1, 200),
    line2: str(a.line2, 200),
    city: str(a.city, 80),
    state: str(a.state, 80),
    pincode: str(a.pincode, 10),
    phone: str(a.phone, 20),
    country: 'IN',
  };
  const bad = (field, message) => (problems[prefix + field] = message);
  if (!out.firstName) bad('firstName', 'Please enter your first name.');
  if (!out.lastName) bad('lastName', 'Please enter your last name.');
  if (!out.line1) bad('line1', 'Please enter your address.');
  if (!out.city) bad('city', 'Please enter your city.');
  if (!INDIAN_STATES.includes(out.state)) bad('state', 'Please choose your state.');
  if (!/^[1-9][0-9]{5}$/.test(out.pincode)) bad('pincode', 'Please enter a 6-digit PIN code.');
  if (!isPhone(out.phone)) bad('phone', 'Please enter a valid phone number.');
  if (a.country && a.country !== 'IN') bad('country', 'We only ship within India.');
  // These are repeated in our emails: without this, anyone could have us mail their link to any address.
  for (const field of ['firstName', 'lastName', 'line1', 'line2', 'city']) {
    if (hasLink(out[field])) bad(field, 'Please leave out web links. If this is part of your address, add a space after the dot.');
  }
  return out;
}

/** Field names in errors: "email", "firstName" … for shipping, "billing.firstName" … for billing. */
export function readCheckout(body = {}) {
  const problems = {};
  const email = str(body.customer?.email, 200).toLowerCase();
  if (!isEmail(email)) problems.email = 'Please enter a valid email address.';
  const shipping = address(body.shipping, '', problems);
  const billing = body.billing ? address(body.billing, 'billing.', problems) : shipping;
  const paymentMethod = ['razorpay', 'cod'].includes(body.paymentMethod) ? body.paymentMethod : '';
  if (!paymentMethod) problems.paymentMethod = 'Please choose how you want to pay.';
  if (Object.keys(problems).length) throw new HttpError(400, 'Please check the highlighted fields.', problems);
  return {
    customer: {
      email,
      name: `${shipping.firstName} ${shipping.lastName}`,
      phone: shipping.phone,
      phoneKey: shipping.phone.replace(/\D/g, '').slice(-10),
    },
    shipping,
    billing,
    paymentMethod,
    note: str(body.note, 500),
    couponCode: str(body.couponCode, 40),
  };
}
