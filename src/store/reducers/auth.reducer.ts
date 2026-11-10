import { deleteRequest, getRequest, patchRequest, postRequest, refreshCustomerSession } from "../../config/axiosConfig";
import { clearSession, setInitialized, setSession, setUser, type Customer, type CustomerSession } from "../slices/auth.slice.ts";
import type { AppDispatch } from "../index.ts";

/** On app start: use the refresh cookie (if any) to restore the shopper's session. */
export function restoreSession() {
    return async (dispatch: AppDispatch) => {
        const session = await refreshCustomerSession();
        if (!session) dispatch(setInitialized());
        return session;
    };
}

/** data: { identifier: email or username, password, remember? } */
export function signInAsyc(data: { identifier: string; password: string; remember?: boolean }) {
    return async (dispatch: AppDispatch) => {
        const res: CustomerSession = await postRequest('auth/login', data);
        dispatch(setSession(res));
        return res;
    };
}

/** Creates the account and signs the shopper in. */
export function signUpAsyc(data: {
    first_name: string; last_name: string; email: string; phone_number: string; password: string; username: string;
    /** Must be true: the shopper ticked "I agree to the Terms and Privacy Policy". */
    accept_terms: true;
}) {
    return async (dispatch: AppDispatch) => {
        const res: CustomerSession = await postRequest('auth/register', data);
        dispatch(setSession(res));
        return res;
    };
}

export function signOutAsyc() {
    return async (dispatch: AppDispatch) => {
        try {
            await postRequest('auth/logout');
        } finally {
            // Sign out locally even if the server couldn't be reached.
            dispatch(clearSession());
        }
        return true;
    };
}

export function getUserProfileAsyc() {
    return async (dispatch: AppDispatch) => {
        const res: Customer = await getRequest('users/me');
        dispatch(setUser(res));
        return res;
    };
}

export function updateUserProfileAsyc(data: Partial<Customer>) {
    return async (dispatch: AppDispatch) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, username, ...changes } = data;
        const res: Customer = await patchRequest('users/me', changes);
        dispatch(setUser(res));
        return res;
    };
}

/** Uploads a new profile photo (PNG, JPG, WebP or GIF, max 5 MB). */
export function uploadAvatarAsync(file: File) {
    return async (dispatch: AppDispatch) => {
        const form = new FormData();
        form.append('file', file);
        const res: Customer = await postRequest('users/me/avatar', form);
        dispatch(setUser(res));
        return res;
    };
}

export function removeAvatarAsync() {
    return async (dispatch: AppDispatch) => {
        const res: Customer = await deleteRequest('users/me/avatar');
        dispatch(setUser(res));
        return res;
    };
}

export type SocialProvider = 'google' | 'apple' | 'facebook';
export interface SignInMethods {
    /** False for accounts created with Google / Apple / Facebook that never set a password. */
    password: boolean;
    providers: { provider: SocialProvider; label: string; available: boolean; linked: boolean; email: string | null }[];
}

export const getSignInMethods = (): Promise<SignInMethods> => getRequest('auth/sign-in-methods');
export const unlinkProvider = (p: SocialProvider): Promise<SignInMethods> => deleteRequest(`auth/sign-in-methods/${p}`);

/** Always resolves; the API never reveals whether the email has an account. */
export const requestPasswordReset = (email: string): Promise<{ ok: true; devResetUrl?: string }> =>
    postRequest('auth/forgot-password', { email });

export const resetPassword = (code: string, password: string) =>
    postRequest('auth/reset-password', { code, password });

/** Leave current_password empty when the account has no password yet. */
export const changePassword = (current_password: string, new_password: string) =>
    postRequest('auth/change-password', current_password ? { current_password, new_password } : { new_password });
