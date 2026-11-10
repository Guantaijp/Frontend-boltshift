import { createSlice, PayloadAction } from '@reduxjs/toolkit'

/** Shopper profile as returned by the API (snake_case, matching the profile forms). */
export interface Customer {
    id: string
    username: string | null
    email: string
    first_name: string
    last_name: string
    phone_number: string
    birthday: string
    gender: string
    apartment_details: string
    street_address: string
    city: string
    country: string
    postal_code: string
    /** Profile photo URL (/api/uploads/…), or '' for none. */
    avatar_url: string
    /** Key of the profile card's background gradient, or '' for the default. */
    profile_cover: string
}

export interface CustomerSession {
    accessToken: string
    user: Customer
}

interface AuthState {
    user: Customer | Record<string, never>
    /** Access token. Kept in memory only; the refresh token is an httpOnly cookie. */
    jwt: string | null
    /** True once the startup session check (cookie refresh) has finished. */
    initialized: boolean
}

const initialState: AuthState = {
    user: {},
    jwt: null,
    initialized: false,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setSession: (state, action: PayloadAction<CustomerSession>) => {
            state.jwt = action.payload.accessToken
            state.user = action.payload.user
            state.initialized = true
        },
        clearSession: (state) => {
            state.jwt = null
            state.user = {}
            state.initialized = true
        },
        setInitialized: (state) => {
            state.initialized = true
        },
        setToken: (state, action: PayloadAction<string | null>) => {
            state.jwt = action.payload
        },
        setUser: (state, action: PayloadAction<Customer | Record<string, never>>) => {
            state.user = action.payload
        },
    },
});

export const { setSession, clearSession, setInitialized, setToken, setUser } = authSlice.actions;

const AuthSlice = authSlice.reducer;
export default AuthSlice;
