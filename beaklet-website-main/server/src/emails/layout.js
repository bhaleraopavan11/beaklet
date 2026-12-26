// One Beaklet-styled frame for every email, in HTML and plain text.
// Templates describe their content as "blocks" so both versions always say the same thing.
const BLUE = '#2C45C4';
const PAPER = '#F9F7F3';

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const inr = (paise) => {
  const rupees = (Number(paise) || 0) / 100;
  return `₹${rupees.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

// Block kinds: a plain string is a paragraph; { heading }, { rows: [[label, value]] }, { button: { label, url } }.
const htmlBlock = (b) => {
  if (typeof b === 'string') return `<p style="margin:0 0 16px;white-space:pre-line">${esc(b)}</p>`;
  if (b.heading) return `<h2 style="margin:24px 0 10px;font-size:17px;color:${BLUE}">${esc(b.heading)}</h2>`;
  if (b.rows) {
    const rows = b.rows
      .map(
        ([label, value]) =>
          `<tr><td style="padding:8px 8px 8px 0;border-bottom:1px solid #e8e4db;white-space:pre-line">${esc(label)}</td>` +
          `<td align="right" style="padding:8px 0;border-bottom:1px solid #e8e4db;white-space:pre-line">${esc(value)}</td></tr>`
      )
      .join('');
    return `<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;font-size:14px">${rows}</table>`;
  }
  return `<p style="margin:24px 0"><a href="${esc(b.button.url)}" style="background:${BLUE};color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:999px;display:inline-block">${esc(b.button.label)}</a></p>`;
};

const textBlock = (b) => {
  if (typeof b === 'string') return b;
  if (b.heading) return b.heading.toUpperCase();
  if (b.rows) return b.rows.map(([label, value]) => `${label}: ${value}`).join('\n');
  return `${b.button.label}: ${b.button.url}`;
};

export function render({ title, blocks, footer, baseUrl }) {
  const content = blocks.filter(Boolean);
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:${PAPER};font-family:Georgia,'Times New Roman',serif;color:#1c1c1c">
<table width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER}"><tr><td align="center" style="padding:28px 14px">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td align="center" style="padding-bottom:18px"><a href="${esc(baseUrl)}"><img src="${esc(baseUrl)}/media/brand/favicon-180.png" width="56" height="56" alt="Beaklet" style="display:block;border:0"></a></td></tr>
<tr><td style="background:#ffffff;border-top:4px solid ${BLUE};border-radius:8px;padding:30px 26px;font-size:15px;line-height:1.6">
<h1 style="margin:0 0 20px;font-size:23px;line-height:1.3;color:${BLUE}">${esc(title)}</h1>
${content.map(htmlBlock).join('\n')}
</td></tr>
<tr><td align="center" style="padding:18px;font-size:12px;color:#77726a;white-space:pre-line">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${title}\n\n${content.map(textBlock).join('\n\n')}\n\n--\n${footer}\n`;
  return { html, text };
}
