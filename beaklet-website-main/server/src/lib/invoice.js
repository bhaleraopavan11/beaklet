// GST invoice as a PDF. "Rs." is used because pdfkit's built-in fonts have no rupee sign.
import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { otherGateway } from './gateway.js';

const require = createRequire(import.meta.url);
const NOTO = '@expo-google-fonts/noto-sans-devanagari';
// The built-in fonts only cover Latin letters. Hindi and Marathi names need an embedded font.
const BEYOND_LATIN = /[^\s\u0020-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/;

export function invoiceFonts(order, store) {
  const printed = JSON.stringify([store.storeName, store.address, order.customer, order.billing, order.shipping, order.lines.map((l) => l.name)]);
  if (!BEYOND_LATIN.test(printed)) return { regular: 'Helvetica', bold: 'Helvetica-Bold' };
  return {
    regular: require.resolve(`${NOTO}/400Regular/NotoSansDevanagari_400Regular.ttf`),
    bold: require.resolve(`${NOTO}/700Bold/NotoSansDevanagari_700Bold.ttf`),
  };
}

const money = (paise) =>
  `Rs. ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (d) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
const addressLines = (a = {}) =>
  [`${a.firstName || ''} ${a.lastName || ''}`.trim(), a.line1, a.line2, [a.city, a.state, a.pincode].filter(Boolean).join(', '), a.phone].filter(Boolean);

const LEFT = 50;
const RIGHT = 545;

export function writeInvoice(order, store, stream) {
  const doc = new PDFDocument({ size: 'A4', margin: LEFT });
  doc.pipe(stream);
  const font = invoiceFonts(order, store);

  doc.font(font.bold).fontSize(20).text(store.storeName, LEFT, 50);
  doc.font(font.regular).fontSize(9).text([...store.address, store.phone, store.storeEmail].filter(Boolean).join('\n'));
  if (store.gstin) doc.text(`GSTIN: ${store.gstin}`);

  doc.moveDown().font(font.bold).fontSize(13).text(store.gstin ? 'Tax invoice' : 'Invoice');
  doc.font(font.regular).fontSize(9);
  doc.text(`Invoice number: ${order.invoiceNumber}`);
  doc.text(`Order: ${order.number}   Date: ${date(order.createdAt)}`);
  doc.text(`Payment: ${order.paymentMethod === 'cod' ? 'Cash on delivery' : `Online (${otherGateway(order) || 'Razorpay'})`}`);
  doc.text(`Place of supply: ${order.shipping?.state || ''}`);

  const top = doc.y + 14;
  doc.font(font.bold).text('Billed to', LEFT, top);
  doc.font(font.regular).text([...addressLines(order.billing || order.shipping), order.customer.email].join('\n'), { width: 230 });
  const billEnd = doc.y;
  doc.font(font.bold).text('Shipped to', 310, top);
  doc.font(font.regular).text(addressLines(order.shipping).join('\n'), 310, doc.y, { width: 230 });

  let y = Math.max(billEnd, doc.y) + 18;
  const row = (cells, bold = false) => {
    doc.font(bold ? font.bold : font.regular).fontSize(9);
    const height = Math.max(doc.heightOfString(cells[0], { width: 270 }), 11);
    if (y + height > 780) {
      doc.addPage();
      y = 50;
    }
    doc.text(cells[0], LEFT, y, { width: 270 });
    doc.text(cells[1], 330, y, { width: 35, align: 'right' });
    doc.text(cells[2], 372, y, { width: 80, align: 'right' });
    doc.text(cells[3], 460, y, { width: RIGHT - 460, align: 'right' });
    y += height + 6;
  };
  const rule = () => {
    doc.moveTo(LEFT, y - 2).lineTo(RIGHT, y - 2).lineWidth(0.5).stroke();
    y += 5;
  };

  row(['Item', 'Qty', 'Price', 'Amount'], true);
  rule();
  for (const l of order.lines) {
    const extra = [l.nib && `nib ${l.nib}`, l.sku].filter(Boolean).join(', ');
    row([extra ? `${l.name} (${extra})` : l.name, String(l.quantity), money(l.unitPricePaise), money(l.unitPricePaise * l.quantity)]);
  }
  rule();
  row(['Subtotal', '', '', money(order.subtotalPaise)]);
  if (order.discountPaise) row([`Discount (${order.coupon?.code || 'coupon'})`, '', '', `- ${money(order.discountPaise)}`]);
  if (order.giftWrapPaise) row(['Gift wrapping', '', '', money(order.giftWrapPaise)]);
  row(['Shipping', '', '', order.shippingPaise ? money(order.shippingPaise) : 'Free']);
  row(['Total (GST included)', '', '', money(order.totalPaise)], true);
  rule();

  // Prices include GST, so this shows what part of the total is tax.
  const { cgstPaise = 0, sgstPaise = 0, igstPaise = 0 } = order.tax || {};
  row(['Value before tax', '', '', money(order.totalPaise - cgstPaise - sgstPaise - igstPaise)]);
  if (cgstPaise || sgstPaise) {
    row(['CGST 9%', '', '', money(cgstPaise)]);
    row(['SGST 9%', '', '', money(sgstPaise)]);
  } else {
    row(['IGST 18%', '', '', money(igstPaise)]);
  }
  if (order.refundedPaise) row(['Refunded', '', '', money(order.refundedPaise)], true);

  doc.end();
}
