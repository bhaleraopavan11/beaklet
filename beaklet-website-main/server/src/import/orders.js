// Old orders, matched by their WooCommerce id (wpId), so running the import again changes nothing.
import { Order } from '../models/Order.js';
import { clean, cleanEmail, sumPaise, toAddress, toDate, toPaise } from './convert.js';

export const STATUS_MAP = {
  pending: 'pending',
  processing: 'processing',
  completed: 'completed',
  'on-hold': 'on_hold',
  'pre-ordered': 'pre_ordered',
  preordered: 'pre_ordered',
  cancelled: 'cancelled',
  refunded: 'refunded',
  failed: 'failed',
};

/** A WooCommerce "extra field" whose name matches, as text. */
function meta(item, pattern) {
  const found = (item.meta_data || []).find((m) => pattern.test(`${m.display_key || m.key}`));
  return clean(found?.display_value ?? found?.value);
}

function nibCode(item) {
  const value = meta(item, /nib/i).toLowerCase();
  if (!value) return undefined;
  if (value === 'ef' || value.includes('extra')) return 'EF';
  return value === 'f' || value.includes('fine') ? 'F' : value.toUpperCase();
}

function toLine(item, findProduct) {
  const quantity = Number(item.quantity) || 0;
  if (quantity < 1) return null;
  const product = findProduct({ id: item.product_id, sku: item.sku, name: item.name });
  const giftNote = meta(item, /gift.*(note|message)/i).slice(0, 200);
  return {
    product: product?._id,
    slug: product?.slug,
    name: clean(item.name),
    sku: clean(item.sku || product?.sku, 80),
    nib: nibCode(item),
    quantity,
    // Before any coupon, GST included (our prices include it; Woo lists the tax separately).
    unitPricePaise: Math.round(sumPaise(item.subtotal, item.subtotal_tax) / quantity),
    giftWrap: Boolean(giftNote || meta(item, /gift.*wrap/i)),
    giftNote: giftNote || undefined,
  };
}

/** GST as charged at the time, split by the name of each tax rate. */
function toTax(o) {
  const tax = { cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
  for (const t of o.tax_lines || []) {
    const kind = /(cgst|sgst|igst)/i.exec(`${t.rate_code} ${t.label}`)?.[1].toLowerCase();
    if (kind) tax[`${kind}Paise`] += sumPaise(t.tax_total, t.shipping_tax_total);
  }
  return tax;
}

/** Turn one Woo order into ours. Returns { order } or { skip: reason }. */
export function toOrder(o, { findProduct, userIds }) {
  const wooStatus = clean(o.status, 40).replace(/^wc-/, '');
  const status = STATUS_MAP[wooStatus];
  if (!status) return { skip: `status "${wooStatus.replace(/[^a-z0-9-]/gi, '')}"` };
  const email = cleanEmail(o.billing?.email);
  if (!email) return { skip: 'no email address' };
  const billing = toAddress(o.billing);
  const shipping = toAddress(o.shipping, o.billing?.phone) || billing;
  if (!shipping) return { skip: 'no address' };
  const lines = (o.line_items || []).map((item) => toLine(item, findProduct)).filter(Boolean);
  if (!lines.length) return { skip: 'no products on it' };

  const createdAt = toDate(o.date_created_gmt) || new Date(0);
  const number = clean(o.number || o.id, 40);
  const fees = (o.fee_lines || []).map((f) => ({ name: clean(f.name), paise: sumPaise(f.total, f.total_tax) }));
  const refunds = (o.refunds || []).map((r) => ({
    amountPaise: Math.abs(toPaise(r.total)),
    reason: clean(r.reason),
    providerRefundId: `woo-${r.id}`,
    by: 'WooCommerce',
    at: toDate(o.date_modified_gmt) || createdAt,
  }));
  const paidAt = toDate(o.date_paid_gmt);
  const method = clean(o.payment_method, 40);
  // Only a real Razorpay payment can be refunded through Razorpay; any other reference is just kept as a note.
  const reference = clean(o.transaction_id, 100);
  const onlinePayment = /razorpay/i.test(method) && /^pay_/.test(reference) ? reference : undefined;
  const coupon = o.coupon_lines?.[0];
  const sold = !['pending', 'cancelled', 'failed'].includes(status);
  // Keep the invoice number the old invoice plugin gave. Without one, mark it as the old order's own,
  // so that downloading it does not use up a number from the new GST invoice series.
  const oldInvoice = meta(o, /^_?wcpdf_invoice_number$/i);

  return {
    order: {
      wpId: Number(o.id),
      number,
      user: userIds.get(o.customer_id) || undefined,
      customer: {
        name: clean(`${o.billing?.first_name ?? ''} ${o.billing?.last_name ?? ''}`, 160),
        email,
        phone: clean(o.billing?.phone, 40),
      },
      shipping,
      billing: billing || undefined,
      lines,
      note: clean(o.customer_note, 1000) || undefined,
      subtotalPaise: (o.line_items || []).reduce((t, i) => t + sumPaise(i.subtotal, i.subtotal_tax), 0),
      giftWrapPaise: fees.filter((f) => /gift/i.test(f.name)).reduce((t, f) => t + f.paise, 0),
      discountPaise: sumPaise(o.discount_total, o.discount_tax),
      shippingPaise: sumPaise(o.shipping_total, o.shipping_tax),
      totalPaise: toPaise(o.total),
      tax: toTax(o),
      coupon: coupon ? { code: clean(coupon.code, 40).toUpperCase(), percent: Number(coupon.nominal_amount) || undefined } : undefined,
      paymentMethod: method === 'cod' ? 'cod' : 'razorpay',
      payment: {
        // Other gateways keep their readable name, so invoices do not call them Razorpay.
        provider: (/razorpay/i.test(method) ? method : clean(o.payment_method_title, 60) || method) || undefined,
        providerPaymentId: onlinePayment,
        paidAt,
      },
      status,
      refunds,
      refundedPaise: refunds.reduce((t, r) => t + r.amountPaise, 0),
      notes: [
        ...(reference && !onlinePayment ? [`WooCommerce payment reference (${method || 'unknown method'}): ${reference}. Refunds are by hand.`] : []),
        ...fees.filter((f) => !/gift/i.test(f.name)).map((f) => `WooCommerce fee "${f.name}": Rs. ${(f.paise / 100).toFixed(2)}`),
      ].map((text) => ({ text, author: 'system', emailedCustomer: false, at: createdAt })),
      isPreOrder: status === 'pre_ordered',
      // The old shop already handled its own stock; we must never "give back" what we did not take.
      stockTaken: false,
      invoiceNumber: oldInvoice || (sold ? `WC-${number}` : undefined),
      createdAt,
      updatedAt: toDate(o.date_modified_gmt) || createdAt,
    },
  };
}

/** Returns the orders that are (or would be) in the database, for counting coupon use. */
export async function importOrders(rows, { write, count, findProduct, userIds }) {
  const imported = [];
  for (const row of rows) {
    let result;
    try {
      result = toOrder(row, { findProduct, userIds });
    } catch {
      result = { skip: 'an amount or date could not be read' };
    }
    if (result.skip) {
      count('orders', `skipped: ${result.skip}`);
      continue;
    }
    const { order } = result;
    // Field names only: the values in a validation error are the customer's own details.
    const invalid = await new Order(order).validate().catch((err) => err);
    if (invalid) {
      count('orders', `skipped: invalid ${Object.keys(invalid.errors).join(', ')}`);
      continue;
    }
    if (order.lines.some((l) => !l.product)) count('orders', 'note: has a product we do not sell (kept by name)');

    const existing = await Order.findOne({ wpId: order.wpId }, { updatedAt: 1 }).lean();
    if (!existing && (await Order.exists({ number: order.number }))) {
      count('orders', 'skipped: order number already used here');
      continue;
    }
    // Something done in the new shop after WooCommerce's last change (a status, a note) wins.
    if (existing && existing.updatedAt > order.updatedAt) {
      count('orders', 'kept (changed in the new shop)');
      imported.push({ ...order, _id: existing._id });
      continue;
    }
    count('orders', existing ? 'updated' : 'new');
    if (!write) {
      imported.push({ ...order, _id: existing?._id });
      continue;
    }
    const { createdAt, notes, ...fields } = order;
    for (const key of Object.keys(fields)) if (fields[key] === undefined) delete fields[key];
    const saved = await Order.findOneAndUpdate(
      { wpId: order.wpId },
      { $set: fields, $setOnInsert: { createdAt, notes } },
      { upsert: true, returnDocument: 'after', timestamps: false, projection: { _id: 1 } }
    ).lean();
    imported.push({ ...order, _id: saved._id });
  }
  return imported;
}
