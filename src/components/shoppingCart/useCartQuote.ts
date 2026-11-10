import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { apiErrorMessage } from '../../config/apiClient';
import { postRequest } from '../../config/axiosConfig';
import type { RootState } from '../../store';
import { isCatalogLine, lineVariant, selectCart, selectVoucher, syncCart, type CartLine } from '../../store/slices/shop.slice';

/** Why a line can't be bought as it is (from the server). */
export type LineIssue =
  | { code: 'unavailable'; message: string }
  | { code: 'out_of_stock'; message: string; available: 0 }
  | { code: 'low_stock'; message: string; available: number };

export interface QuoteLine {
  productId: number;
  variant: string;
  quantity: number;
  name: string;
  image: string;
  unitPrice: number;
  compareAtPrice: number | null;
  lineTotal: number;
  vatIncluded: boolean;
  /** Units that can be bought; null = no limit. */
  available: number | null;
  onDeal: boolean;
  issue: LineIssue | null;
}

/** POST /api/cart/quote */
export interface CartQuote {
  lines: QuoteLine[];
  voucher:
    | { valid: true; code: string; description: string; discount: number; freeShipping: boolean; message: string }
    | { valid: false; code: string; reason?: string; message: string }
    | null;
  totals: {
    subtotal: number;
    discount: number;
    vatIncluded: number;
    vatAdded: number;
    vatRate: number;
    /** null until a county and delivery method are chosen. */
    shipping: number | null;
    total: number;
  };
  currency: string;
}

const SAMPLE_ISSUE: LineIssue = { code: 'unavailable', message: 'This is a sample product and can’t be ordered.' };

/** The server's view of a cart line (sample products get a local "can't be ordered"). */
export const quoteLineFor = (quote: CartQuote | null, l: CartLine): Pick<QuoteLine, 'issue' | 'available' | 'onDeal' | 'compareAtPrice'> | null => {
  if (!isCatalogLine(l)) return { issue: SAMPLE_ISSUE, available: 0, onDeal: false, compareAtPrice: null };
  return quote?.lines.find((q) => q.productId === l.id && q.variant === lineVariant(l)) ?? null;
};

/** The cart as the API expects it (prices are never sent; the server looks them up). */
export const cartPayload = (cart: CartLine[]) =>
  cart.filter(isCatalogLine).map((l) => ({ productId: l.id, variant: lineVariant(l) || undefined, quantity: l.quantity }));

/**
 * Re-prices the cart on the server whenever it, the voucher, the shopper or the delivery
 * choice changes: today's prices, flash deals, stock, VAT and delivery. Updates the saved
 * cart with the server's prices so every page shows the same numbers.
 */
export function useCartQuote(delivery: { county?: string; shippingMethodId?: string | null } = {}) {
  const dispatch = useDispatch();
  const cart = useSelector(selectCart);
  const voucher = useSelector(selectVoucher);
  const signedIn = useSelector((s: RootState) => !!s.auth.jwt);
  const [quote, setQuote] = useState<CartQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);

  // Prices are left out on purpose: syncing them must not trigger another quote.
  const key = JSON.stringify([
    cart.map((l) => `${l.id}|${lineVariant(l)}|${l.quantity}`),
    voucher?.code ?? '',
    delivery.county ?? '',
    delivery.shippingMethodId ?? '',
    signedIn,
    nonce,
  ]);

  const sampleLines = cart.filter((l) => !isCatalogLine(l));

  useEffect(() => {
    if (!cart.some(isCatalogLine)) {
      setQuote(null);
      setError('');
      return;
    }
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      postRequest('cart/quote', {
        lines: cartPayload(cart),
        voucherCode: voucher?.code,
        county: delivery.county || undefined,
        shippingMethodId: delivery.shippingMethodId || undefined,
      })
        .then((q: CartQuote) => {
          if (id !== seq.current) return;
          setQuote(q);
          setError('');
          dispatch(syncCart(q.lines.filter((l) => l.issue?.code !== 'unavailable')));
        })
        .catch((err) => {
          if (id !== seq.current) return;
          setError(apiErrorMessage(err, 'We couldn’t check today’s prices. Check your connection and try again.'));
        })
        .finally(() => id === seq.current && setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const issues = (quote ? quote.lines.filter((l) => l.issue).length : 0) + sampleLines.length;
  return {
    quote,
    loading,
    error,
    /** Number of lines that must be fixed before checkout. */
    issues,
    /** Up to date and checkout can go ahead. */
    ready: !!quote && !loading && !error && issues === 0,
    refresh: () => setNonce((n) => n + 1),
  };
}
