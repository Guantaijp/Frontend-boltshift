/** VAT maths shared by checkout and admin. Mirrors backend/src/settings/tax-settings.ts. */

export interface TaxInfo {
  /** Percent, e.g. 16. */
  vatRate: number;
  /** Store default: product prices already contain VAT (products can override). */
  pricesIncludeVat: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function vatBreakdown(amount: number, ratePercent: number, included: boolean) {
  const r = ratePercent / 100;
  if (included) {
    const net = round2(amount / (1 + r));
    return { net, vat: round2(amount - net), gross: round2(amount) };
  }
  const vat = round2(amount * r);
  return { net: round2(amount), vat, gross: round2(amount + vat) };
}

/**
 * VAT for a cart. A voucher discount is shared across lines in proportion to their value.
 * `included` is VAT already inside the prices; `added` is VAT the customer pays on top.
 */
export function cartVat(
  lines: { price: number; quantity: number; vatIncluded?: boolean }[],
  discount: number,
  tax: TaxInfo,
) {
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const factor = subtotal > 0 ? Math.max(0, subtotal - discount) / subtotal : 0;
  let included = 0;
  let added = 0;
  for (const l of lines) {
    const inc = l.vatIncluded ?? tax.pricesIncludeVat;
    const b = vatBreakdown(l.price * l.quantity * factor, tax.vatRate, inc);
    if (inc) included += b.vat;
    else added += b.vat;
  }
  return { included: round2(included), added: round2(added), total: round2(included + added) };
}
