import type { ShippingConfig } from './shipping';
export type { ShippingConfig } from './shipping';

/** Used only if the API can't be reached when the app loads. */
export const defaultShippingConfig: ShippingConfig = {
  methods: [
    { id: 'free', name: 'Free Shipping', time: '5–7 days', price: 0, freeOver: null, enabled: true, countySurcharge: false },
    { id: 'standard', name: 'Standard Shipping', time: '3–5 days', price: 500, freeOver: 10000, enabled: true },
    { id: 'express', name: 'Express Shipping', time: '1–2 days', price: 1000, freeOver: null, enabled: true },
  ],
  surcharges: [],
  otherCountiesExtra: 0,
};
