// What the browser needs to know before checkout. Public keys and ids only, never a secret.
import { Router } from 'express';
import { wrap } from '../lib/http.js';
import { razorpayReady } from '../lib/razorpay.js';
import { getSettings } from '../lib/settings.js';

const router = Router();

router.get(
  '/',
  wrap(async (_req, res) => {
    const s = await getSettings();
    res.json({
      razorpayReady: razorpayReady(),
      codEnabled: s.codEnabled,
      store: {
        storeName: s.storeName,
        storeEmail: s.storeEmail,
        phone: s.phone,
        address: s.address,
        gstin: s.gstin,
        freeShippingLabel: s.freeShippingLabel,
      },
      analytics: {
        gaId: process.env.GA_ID || '',
        clarityId: process.env.CLARITY_ID || '',
        metaPixelId: process.env.META_PIXEL_ID || '',
      },
    });
  })
);

export default router;
