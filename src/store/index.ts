import { combineReducers , configureStore} from '@reduxjs/toolkit'
import ProductSlice from './slices/product.slice'
import AuthSlice from './slices/auth.slice'
import ShopSlice, { isCatalogLine } from './slices/shop.slice'
import NotificationsSlice from './slices/notifications.slice'

// Auth is never persisted: the access token lives in memory and the session is
// restored on load from the httpOnly refresh cookie (see restoreSession()).
const loadState = () => {
    try {
        const serializedState = localStorage.getItem('state')
        if(serializedState === null) {
            return undefined
        }
        // Notifications come from the API; older builds saved sample ones here, so drop them.
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { auth: _auth, notifications: _notifications, ...rest } = JSON.parse(serializedState)
        // Drop lines saved from the old sample pages ("mock-3", "cat-5", "top-1"):
        // they aren't real products and can't be ordered.
        if (rest.shop) {
            const shop = rest.shop
            rest.shop = {
                ...shop,
                cart: Array.isArray(shop.cart) ? shop.cart.filter(isCatalogLine) : [],
                wishlist: Array.isArray(shop.wishlist) ? shop.wishlist.filter(isCatalogLine) : [],
            }
            if (!rest.shop.cart.length) rest.shop.voucher = null
        }
        return rest
    } catch(err) {
        return undefined
    }
}

const persistedState = loadState()

const rootReducer = combineReducers({
    products: ProductSlice,
    auth: AuthSlice,
    shop: ShopSlice,
    notifications: NotificationsSlice,
})

export const store = configureStore({
    preloadedState: persistedState,
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({ serializableCheck: false ,immutableCheck: false}),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

const saveState = (state: RootState) => {
    try {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { auth: _auth, notifications: _notifications, ...rest } = state
        localStorage.setItem('state', JSON.stringify(rest))
    } catch(err) {
        console.log(err)
    }
}

store.subscribe(() => {
    saveState(store.getState())
})

// Old builds stored the token here; it's no longer used.
try { localStorage.removeItem('token') } catch { /* storage unavailable */ }

export default  store
