/** Delivery methods and county surcharges (Admin → Settings → Shipping). Mirrors backend/src/settings/shipping-settings.ts. */

export const KENYA_COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa',
  'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi',
  'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos',
  'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', "Murang'a",
  'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu',
  'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans Nzoia', 'Turkana',
  'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot',
];

export interface ShippingMethod {
  id: string;
  name: string;
  time: string;
  price: number;
  /** Subtotal at or above which the method's price is waived; null = never free. */
  freeOver: number | null;
  enabled: boolean;
  /** Add the county surcharge to this method. Missing = true (settings saved before this option). */
  countySurcharge?: boolean;
}

export interface CountySurcharge { county: string; extra: number }

export interface ShippingConfig {
  methods: ShippingMethod[];
  surcharges: CountySurcharge[];
  otherCountiesExtra: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Method price (waived at `freeOver`) plus the county surcharge, unless the method turns it off. Mirrors the API. */
export function shippingFee(cfg: ShippingConfig, methodId: string, county: string, subtotal: number) {
  const m = cfg.methods.find((x) => x.id === methodId && x.enabled);
  if (!m) return null;
  const base = m.freeOver !== null && subtotal >= m.freeOver ? 0 : m.price;
  const s = cfg.surcharges.find((x) => x.county === county);
  const surcharge = !county || m.countySurcharge === false ? 0 : s ? s.extra : cfg.otherCountiesExtra;
  return { fee: round2(base + surcharge), base, surcharge };
}
