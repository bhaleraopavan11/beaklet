import { Setting } from '../models/Setting.js';

// What the live shop shows today. Admin can change any of these; only changed values are saved.
export const DEFAULTS = Object.freeze({
  storeName: 'Beaklet',
  storeEmail: 'official@beaklet.com',
  phone: '+91 86526 52512',
  address: [
    'Clotite Private Limited',
    'A-3804, Floor 38, T8 Lodha Altia, Wadala Truck Terminal Road',
    'Antop Hill, Mumbai, Maharashtra 400037',
  ],
  gstin: '27AAMCC6526C1ZP',
  codEnabled: true,
  freeShippingLabel: 'Free shipping',
  unpaidMinutes: 60,
  cartReminders: true,
});

export async function getSettings() {
  const saved = (await Setting.findById('shop').lean()) || {};
  const out = {};
  for (const [key, fallback] of Object.entries(DEFAULTS)) out[key] = saved[key] ?? fallback;
  return out;
}

export async function saveSettings(changes) {
  await Setting.updateOne({ _id: 'shop' }, { $set: changes }, { upsert: true });
  return getSettings();
}
