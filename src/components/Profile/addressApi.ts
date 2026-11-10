import { deleteRequest, getRequest, postRequest, putRequest } from '../../config/axiosConfig';

/** One saved delivery address (Account → Addresses), as the API returns it. */
export interface SavedAddress {
  id: string;
  label: string;
  full_name: string;
  phone: string;
  apartment: string;
  street: string;
  city: string;
  /** One of KENYA_COUNTIES. */
  county: string;
  notes: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

/** What the add / edit form sends. */
export type AddressInput = Pick<SavedAddress, 'label' | 'full_name' | 'phone' | 'apartment' | 'street' | 'city' | 'county' | 'notes'> & {
  is_default?: boolean;
};

// Every write returns the whole list, default first.
export const listAddresses = (): Promise<SavedAddress[]> => getRequest('users/me/addresses');
export const createAddress = (a: AddressInput): Promise<{ id: string; list: SavedAddress[] }> => postRequest('users/me/addresses', a);
export const updateAddress = (id: string, a: AddressInput): Promise<SavedAddress[]> => putRequest(`users/me/addresses/${id}`, a);
export const setDefaultAddress = (id: string): Promise<SavedAddress[]> => postRequest(`users/me/addresses/${id}/default`);
export const deleteAddress = (id: string): Promise<SavedAddress[]> => deleteRequest(`users/me/addresses/${id}`);

/** "Apt 4B, Kenyatta Avenue" — for one-line summaries. */
export const streetLine = (a: Pick<SavedAddress, 'apartment' | 'street'>) => [a.apartment, a.street].filter(Boolean).join(', ');
