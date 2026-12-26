import { Router } from 'express';
import { audit } from '../../lib/audit.js';
import { HttpError, wrap } from '../../lib/http.js';
import { imageUpload, saveImages } from '../../lib/uploads.js';

// POST /api/admin/uploads  (multipart, field "file") -> { url } for a product picture.
const router = Router();
router.post(
  '/',
  imageUpload('file', 1),
  wrap(async (req, res) => {
    if (!req.files?.length) throw new HttpError(400, 'Please choose a picture.');
    const [name] = await saveImages(req.files, 'products');
    await audit(req, 'product.upload', 'upload', name, { label: name });
    res.status(201).json({ url: `/uploads/${name}` });
  })
);
export default router;
