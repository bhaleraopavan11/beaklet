import { Router } from 'express';
import { audit } from '../../lib/audit.js';
import { diff } from '../../lib/auditDiff.js';
import { HttpError, isEmail, str, wrap } from '../../lib/http.js';
import { getSettings, saveSettings } from '../../lib/settings.js';

const router = Router();

function readSettings(body = {}) {
  const out = {};
  const problems = {};
  for (const [field, max] of [['storeName', 80], ['storeEmail', 200], ['phone', 30], ['gstin', 20], ['freeShippingLabel', 80]]) {
    if (body[field] !== undefined) out[field] = str(body[field], max);
  }
  if (out.storeName === '') problems.storeName = 'Please enter the store name.';
  if (out.storeEmail !== undefined && !isEmail(out.storeEmail)) problems.storeEmail = 'Please enter a valid email address.';
  if (out.gstin) out.gstin = out.gstin.toUpperCase();
  if (out.gstin && !/^[0-9A-Z]{15}$/.test(out.gstin)) problems.gstin = 'A GSTIN has 15 letters and numbers.';
  if (body.address !== undefined) {
    const lines = Array.isArray(body.address) ? body.address : String(body.address).split('\n');
    out.address = lines.map((l) => str(l, 200)).filter(Boolean).slice(0, 8);
  }
  for (const field of ['codEnabled', 'cartReminders']) {
    if (body[field] !== undefined) out[field] = body[field] === true || body[field] === 'true';
  }
  if (body.unpaidMinutes !== undefined) {
    out.unpaidMinutes = Number(body.unpaidMinutes);
    // Under 15 minutes would cancel orders while people are still paying.
    if (!Number.isInteger(out.unpaidMinutes) || out.unpaidMinutes < 15 || out.unpaidMinutes > 10080) {
      problems.unpaidMinutes = 'Enter minutes between 15 and 10080.';
    }
  }
  if (Object.keys(problems).length) throw new HttpError(400, 'Please check the highlighted fields.', problems);
  return out;
}

router.get('/', wrap(async (_req, res) => res.json(await getSettings())));
router.put(
  '/',
  wrap(async (req, res) => {
    const input = readSettings(req.body);
    const before = await getSettings();
    const after = await saveSettings(input);
    const changes = diff(before, after, Object.keys(input));
    if (Object.keys(changes).length) await audit(req, 'settings.update', 'settings', 'shop', { label: 'Shop settings', changes });
    res.json(after);
  })
);

export default router;
