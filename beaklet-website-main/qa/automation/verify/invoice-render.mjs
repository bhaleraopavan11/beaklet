// Writes a sample invoice with Hindi/Marathi customer details and renders page 1 to a PNG for a visual
// check (BUG-010). Needs pdfjs-dist 4 and @napi-rs/canvas next to the installed packages:
//   node qa/automation/verify/invoice-render.mjs <output.png>
import { createWriteStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { invoiceFonts, writeInvoice } from '../../../server/src/lib/invoice.js';

const require = createRequire(import.meta.url);
const png = path.resolve(process.argv[2] || 'invoice.png');
const pdf = png.replace(/\.png$/, '.pdf');
const address = { firstName: 'आशा', lastName: 'कुलकर्णी', line1: '१२, शिवाजी नगर रस्ता', city: 'पुणे', state: 'Maharashtra', pincode: '411005', phone: '9876543210' };
const order = {
  number: 'BK-1001',
  invoiceNumber: 'BKL-000001',
  createdAt: new Date('2026-12-24T10:00:00Z'),
  paymentMethod: 'cod',
  customer: { email: 'asha@example.com' },
  shipping: address,
  billing: address,
  lines: [{ name: 'Beaklet Kyoto', nib: 'F', sku: 'BK-KYO', quantity: 1, unitPricePaise: 375300 }],
  subtotalPaise: 375300,
  totalPaise: 375300,
  tax: { cgstPaise: 28625, sgstPaise: 28625 },
};
const store = { storeName: 'Beaklet', address: ['Clotite Private Limited', 'Mumbai, Maharashtra'], gstin: '27AAMCC6526C1ZP', phone: '', storeEmail: 'official@beaklet.com' };
console.log('font used:', path.basename(invoiceFonts(order, store).regular));

await new Promise((resolve) => {
  const out = createWriteStream(pdf);
  out.on('finish', resolve);
  writeInvoice(order, store, out);
});

const canvasLibrary = require('@napi-rs/canvas');
// pdf.js draws glyphs with these browser types; Node needs them provided.
Object.assign(globalThis, { Path2D: canvasLibrary.Path2D, DOMMatrix: canvasLibrary.DOMMatrix, ImageData: canvasLibrary.ImageData });
const pdfjs = await import(pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
const { createCanvas } = canvasLibrary;
const fonts = `${path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts').replace(/\\/g, '/')}/`;
const document = await pdfjs.getDocument({ data: new Uint8Array(await readFile(pdf)), standardFontDataUrl: fonts }).promise;
const page = await document.getPage(1);
const viewport = page.getViewport({ scale: 1.6 });
const canvas = createCanvas(viewport.width, Math.round(viewport.height * 0.55)); // the top half holds the details
const context = canvas.getContext('2d');
context.fillStyle = '#fff';
context.fillRect(0, 0, canvas.width, canvas.height);
await page.render({ canvasContext: context, viewport }).promise;
await writeFile(png, canvas.toBuffer('image/png'));
console.log('rendered', png);
