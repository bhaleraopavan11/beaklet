import { Router } from 'express';
import { requireAdminUser } from '../../lib/auth.js';
import auditLog from './audit.js';
import carts from './carts.js';
import coupons from './coupons.js';
import customers from './customers.js';
import messages from './messages.js';
import orders from './orders.js';
import products from './products.js';
import reviews from './reviews.js';
import security from './security.js';
import settings from './settings.js';
import subscribers from './subscribers.js';
import summary from './summary.js';
import uploads from './uploads.js';

// Everything below /api/admin is for signed-in admins only. The guard sits here, once, so no route can forget it.
const router = Router();
router.use(requireAdminUser);
router.use('/audit', auditLog);
router.use('/security', security);
router.use('/summary', summary);
router.use('/orders', orders);
router.use('/products', products);
router.use('/uploads', uploads);
router.use('/coupons', coupons);
router.use('/customers', customers);
router.use('/reviews', reviews);
router.use('/messages', messages);
router.use('/subscribers', subscribers);
router.use('/carts', carts);
router.use('/settings', settings);

export default router;
