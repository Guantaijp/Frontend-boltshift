import { createApiClient } from './apiClient.ts';
import store from '../store/index.ts';
import { clearSession, setSession, type CustomerSession } from '../store/slices/auth.slice.ts';

/** Storefront API client: attaches the shopper's access token and refreshes it when it expires. */
export const { client: axiosClient, refresh: refreshCustomerSession } = createApiClient<CustomerSession>({
    refreshPath: 'auth/refresh',
    getToken: () => store.getState().auth.jwt,
    onRefreshed: (session) => store.dispatch(setSession(session)),
    onSessionExpired: () => store.dispatch(clearSession()),
});

export async function getRequest(URL: string) {
    const response = await axiosClient.get(URL);
    return response.data;
}
export async function postRequest(URL: string, payload?: unknown) {
    const response = await axiosClient.post(URL, payload);
    return response.data;
}
export async function putRequest(URL: string, payload: unknown) {
    const response = await axiosClient.put(URL, payload);
    return response.data;
}
export async function deleteRequest(URL: string) {
    const response = await axiosClient.delete(URL);
    return response.data;
}
export async function patchRequest(URL: string, payload: unknown) {
    const response = await axiosClient.patch(URL, payload);
    return response.data;
}
