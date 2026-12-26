// Sending email. Without SMTP settings nothing leaves the server: it is printed and recorded instead.
import nodemailer from 'nodemailer';
import { hideSecrets } from '../lib/security.js';
import { DEFAULTS, getSettings } from '../lib/settings.js';
import { EmailLog } from '../models/EmailLog.js';
import { render } from './layout.js';
import { templates } from './templates.js';

export const publicUrl = () => (process.env.PUBLIC_URL || 'http://localhost:5173').replace(/\/+$/, '');

const SHOP_EMAILS = ['order_new_shop', 'order_failed_shop', 'low_stock_shop', 'contact_shop', 'return_shop'];

// An email with the default shop details is better than no email.
const store = () => getSettings().catch(() => DEFAULTS);

let transport;
let transportUrl;
function mailer() {
  if (process.env.SMTP_URL !== transportUrl) {
    transportUrl = process.env.SMTP_URL;
    transport = transportUrl ? nodemailer.createTransport(transportUrl) : null;
  }
  return transport;
}

// In production the logs must not contain links that sign someone in or open their cart.
const redact = (text) => (process.env.NODE_ENV === 'production' ? hideSecrets(text) : text);

/** Send one of the shop's emails. Never throws: a mail problem must not break an order or a sign-up. */
export async function sendEmail(name, { to, data = {} } = {}) {
  let record = { name, to: String(to || ''), subject: '', text: '', status: 'failed' };
  try {
    const template = templates[name];
    if (!template) throw new Error(`Unknown email "${name}"`);
    const shop = await store();
    if (!record.to && SHOP_EMAILS.includes(name)) record.to = shop.storeEmail;
    if (!record.to) throw new Error('No recipient');

    const ctx = { store: shop, baseUrl: publicUrl() };
    const mail = template({ data, ctx });
    const footer = [shop.storeName, ...(shop.address || []), shop.storeEmail, shop.phone].filter(Boolean).join('\n');
    const { html, text } = render({ ...mail, footer, baseUrl: ctx.baseUrl });
    record.subject = mail.subject.replace(/[\r\n]+/g, ' ');
    record.text = redact(text);

    const smtp = mailer();
    if (smtp) {
      await smtp.sendMail({
        from: process.env.MAIL_FROM || `${shop.storeName} <${shop.storeEmail}>`,
        to: record.to,
        // Replying to a form notification should answer the customer, not ourselves.
        replyTo: name === 'contact_shop' || name === 'return_shop' ? data.email : shop.storeEmail,
        subject: record.subject,
        html,
        text,
      });
      record.status = 'sent';
    } else {
      record.status = 'logged';
      if (process.env.NODE_ENV !== 'test') console.log(`[email:${name}] to ${record.to}: ${record.subject}\n${record.text}`);
    }
  } catch (err) {
    record = { ...record, status: 'failed', error: err.message };
    console.error(`[email:${name}] not sent: ${err.message}`);
  }
  await EmailLog.create(record).catch((err) => console.error(`[email] could not record it: ${err.message}`));
  return record.status;
}
