import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { audit } from '../../lib/audit.js';
import { HttpError, isId, listResult, pageParams, searchRegex, wrap } from '../../lib/http.js';
import { uploadRoot } from '../../lib/uploads.js';
import { Message } from '../../models/Forms.js';

const router = Router();

// ?status=new|handled, ?kind=contact|return
router.get(
  '/',
  wrap(async (req, res) => {
    const paging = pageParams(req.query);
    const filter = {};
    if (req.query.status === 'new') filter.handled = false;
    if (req.query.status === 'handled') filter.handled = true;
    if (['contact', 'return'].includes(req.query.kind)) filter.kind = req.query.kind;
    if (req.query.q) {
      const q = searchRegex(req.query.q);
      filter.$or = [{ name: q }, { email: q }, { orderNumber: q }, { message: q }];
    }
    const [items, total] = await Promise.all([
      Message.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      Message.countDocuments(filter),
    ]);
    res.json(listResult(items, total, paging));
  })
);

router.patch(
  '/:id',
  wrap(async (req, res) => {
    const handled = req.body?.handled === true;
    const message = isId(req.params.id) && (await Message.findByIdAndUpdate(req.params.id, { handled }, { returnDocument: 'after' }).lean());
    if (!message) throw new HttpError(404, 'Message not found');
    res.json(message);
  })
);

// Deletes the message and its photos for good.
router.delete(
  '/:id',
  wrap(async (req, res) => {
    const message = isId(req.params.id) && (await Message.findByIdAndDelete(req.params.id).lean());
    if (!message) throw new HttpError(404, 'Message not found');
    await Promise.all((message.photos || []).map((name) => fs.rm(path.join(uploadRoot(), 'returns', path.basename(name)), { force: true })));
    await audit(req, 'message.delete', 'message', message._id, { label: [message.kind, message.orderNumber].filter(Boolean).join(' ') });
    res.json({ ok: true });
  })
);

// Customers' photos are private: this admin-only route is the only way to see them.
router.get(
  '/:id/photos/:index',
  wrap(async (req, res) => {
    const message = isId(req.params.id) && (await Message.findById(req.params.id).lean());
    const name = message && /^\d$/.test(req.params.index) && message.photos?.[Number(req.params.index)];
    if (!name) throw new HttpError(404, 'Photo not found');
    res.set('Cache-Control', 'private, no-store');
    res.sendFile(path.basename(name), { root: path.join(uploadRoot(), 'returns') }, (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: 'Photo not found' });
    });
  })
);

export default router;
