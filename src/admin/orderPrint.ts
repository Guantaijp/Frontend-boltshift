import { currencyLocale, formatMoney, getStore } from '../config/store';
import { type AdminOrder, methodLabel, paymentLabel } from './orders';

/** Printable invoices and packing slips, opened in their own window so the admin chrome isn't printed. */

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const money = (n: number) => esc(formatMoney(n, 2));
const date = (d: string) => new Date(d).toLocaleDateString(currencyLocale(), { day: 'numeric', month: 'long', year: 'numeric' });

const address = (o: AdminOrder) =>
  [o.customer.name, o.address.apartment, o.address.street, `${o.address.city}, ${o.address.county}`, o.address.country, o.customer.phone]
    .filter(Boolean)
    .map(esc)
    .join('<br>');

function header(o: AdminOrder, title: string) {
  const s = getStore();
  return `
    <header>
      <div><h1>${esc(s.storeName)}</h1><p class="muted">${esc(s.address).replace(/\n/g, '<br>')}<br>${esc(s.supportEmail)} · ${esc(s.supportPhone)}</p></div>
      <div class="right"><h2>${esc(title)}</h2><p><b>${esc(o.orderNo)}</b><br>${date(o.createdAt)}</p></div>
    </header>
    <section class="cols">
      <div><h3>Ship to</h3><p>${address(o)}</p></div>
      <div><h3>Delivery</h3><p>${esc(o.shipping.name)}${o.trackingNumber ? `<br>${esc(o.courier)} · ${esc(o.trackingNumber)}` : ''}</p></div>
      <div><h3>Payment</h3><p>${esc(methodLabel[o.paymentMethod])}<br>${esc(paymentLabel[o.paymentStatus])}</p></div>
    </section>`;
}

function invoice(o: AdminOrder) {
  const rows = o.lines
    .map((l) => `<tr><td>${esc(l.name)}<div class="muted">SKU ${esc(l.sku)}</div></td><td class="num">${l.quantity}</td><td class="num">${money(l.unitPrice)}</td><td class="num">${money(l.lineTotal)}</td></tr>`)
    .join('');
  const sum = (label: string, v: string, cls = '') => `<tr class="${cls}"><td colspan="3">${esc(label)}</td><td class="num">${v}</td></tr>`;
  return `<article>${header(o, 'Invoice')}
    <table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot>
      ${sum('Subtotal', money(o.subtotal))}
      ${o.discount ? sum(`Discount${o.voucherCode ? ` (${o.voucherCode})` : ''}`, `− ${money(o.discount)}`) : ''}
      ${sum('Shipping', o.shipping.fee ? money(o.shipping.fee) : 'Free')}
      ${o.vatAdded ? sum(`VAT ${o.vatRate}%`, money(o.vatAdded)) : ''}
      ${sum('Total', money(o.total), 'total')}
      ${o.vatIncluded ? sum(`Includes VAT ${o.vatRate}%`, money(o.vatIncluded), 'muted') : ''}
      ${o.refundedAmount ? sum('Refunded', `− ${money(o.refundedAmount)}`) : ''}
    </tfoot></table>
    <p class="muted foot">Thank you for shopping with ${esc(getStore().storeName)}.</p>
  </article>`;
}

function packingSlip(o: AdminOrder) {
  const rows = o.lines
    .map((l) => `<tr><td class="box">☐</td><td>${esc(l.name)}</td><td>${esc(l.sku)}</td><td class="num"><b>${l.quantity}</b></td></tr>`)
    .join('');
  return `<article>${header(o, 'Packing slip')}
    <table><thead><tr><th></th><th>Item</th><th>SKU</th><th class="num">Qty</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="3">Total items</td><td class="num"><b>${o.itemCount}</b></td></tr></tfoot></table>
    ${o.note ? `<p><b>Customer note:</b> ${esc(o.note)}</p>` : ''}
    ${o.paymentMethod === 'cod' && o.paymentStatus !== 'paid' ? `<p class="cod">Collect ${money(o.total)} cash on delivery</p>` : ''}
  </article>`;
}

const css = `
  *{box-sizing:border-box} body{font:13px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#101828;margin:0}
  article{padding:32px 40px;page-break-after:always} article:last-child{page-break-after:auto}
  header{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #101828;padding-bottom:16px}
  h1{font-size:20px;margin:0 0 4px} h2{font-size:18px;margin:0 0 4px;text-transform:uppercase;letter-spacing:.05em} h3{font-size:11px;text-transform:uppercase;color:#667085;margin:0 0 4px}
  .right{text-align:right} .muted{color:#667085;font-size:12px} p{margin:0}
  .cols{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin:20px 0}
  table{width:100%;border-collapse:collapse} th{text-align:left;font-size:11px;text-transform:uppercase;color:#667085;border-bottom:1px solid #D0D5DD;padding:8px 6px}
  td{padding:8px 6px;border-bottom:1px solid #EAECF0;vertical-align:top} .num{text-align:right;white-space:nowrap} .box{width:24px;font-size:16px}
  tfoot td{border:0;padding:4px 6px;text-align:right} tfoot td:first-child{text-align:right} tr.total td{font-size:15px;font-weight:700;border-top:2px solid #101828;padding-top:8px}
  .foot{margin-top:32px} .cod{margin-top:16px;padding:10px;border:2px dashed #B54708;font-weight:700;font-size:15px}
  @page{margin:12mm} @media print{article{padding:0 0 24px}}`;

/** Open the print dialog for one or more orders. Returns false if the browser blocked the window. */
export function printOrders(orders: AdminOrder[], kind: 'invoice' | 'slip') {
  const w = window.open('', '_blank', 'width=900,height=1000');
  if (!w) return false;
  const title = kind === 'invoice' ? 'Invoice' : 'Packing slip';
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} ${orders.length === 1 ? esc(orders[0].orderNo) : `(${orders.length})`}</title><style>${css}</style></head><body>${orders.map(kind === 'invoice' ? invoice : packingSlip).join('')}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
  return true;
}
