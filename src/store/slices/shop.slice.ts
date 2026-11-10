import { createSlice, PayloadAction } from '@reduxjs/toolkit'

/**
 * Client-side cart and wishlist. Persisted through the store's localStorage
 * subscriber. `key` is unique across product sources (e.g. "top-1", "p-3")
 * because the mock lists reuse numeric ids.
 */
export interface ShopProduct {
    key: string
    id: number
    name: string
    price: number
    image: string
    /** Price already contains VAT; when missing, the store default applies. */
    vatIncluded?: boolean
    /** Variant key, e.g. "Black / 128GB" (catalog products with options). */
    variant?: string
}

/** The variant of a cart line (older carts only had it inside the key: "p-12-Black / 128GB"). */
export const lineVariant = (l: Pick<ShopProduct, 'key' | 'id' | 'variant'>) =>
    l.variant ?? (l.key.startsWith(`p-${l.id}-`) ? l.key.slice(`p-${l.id}-`.length) : '')

/**
 * Lines from the real catalog ("p-12", "p-12-Black", or "deal-12" from older builds).
 * Others ("top-1", "cat-3", "mock-4") come from sample pages and can't be ordered.
 */
export const isCatalogLine = (l: Pick<ShopProduct, 'key'>) => /^(p|deal)-\d+/.test(l.key)

/** Server prices for a line, from POST /cart/quote. */
export interface LinePricing {
    productId: number
    variant: string
    name: string
    image: string
    unitPrice: number
    vatIncluded: boolean
}

export interface CartLine extends ShopProduct {
    quantity: number
}

/** A voucher code the server accepted for the current cart (re-checked whenever the cart changes). */
export interface AppliedVoucher {
    code: string
    description: string
    discount: number
    freeShipping: boolean
    message: string
}

interface ShopState {
    cart: CartLine[]
    wishlist: ShopProduct[]
    voucher?: AppliedVoucher | null
}

const initialState: ShopState = { cart: [], wishlist: [], voucher: null }

const shopSlice = createSlice({
    name: 'shop',
    initialState,
    reducers: {
        addToCart(state, action: PayloadAction<ShopProduct & { quantity?: number }>) {
            const { quantity = 1, ...product } = action.payload
            const line = state.cart.find((l) => l.key === product.key)
            if (line) line.quantity += quantity
            else state.cart.push({ ...product, quantity })
        },
        setCartQuantity(state, action: PayloadAction<{ key: string; quantity: number }>) {
            const line = state.cart.find((l) => l.key === action.payload.key)
            if (line) line.quantity = Math.max(1, action.payload.quantity)
        },
        removeFromCart(state, action: PayloadAction<string>) {
            state.cart = state.cart.filter((l) => l.key !== action.payload)
            if (!state.cart.length) state.voucher = null
        },
        /**
         * Apply today's catalog prices, names and photos from the server, and merge lines
         * that are the same product (e.g. added from a deal card and from its page).
         */
        syncCart(state, action: PayloadAction<LinePricing[]>) {
            const byId = new Map(action.payload.map((p) => [`${p.productId}|${p.variant}`, p]))
            const merged: CartLine[] = []
            const seen = new Map<string, CartLine>()
            for (const l of state.cart) {
                const id = `${l.id}|${lineVariant(l)}`
                const prev = seen.get(id)
                if (prev) { prev.quantity += l.quantity; continue }
                const p = byId.get(id)
                if (p) {
                    if (l.price !== p.unitPrice) l.price = p.unitPrice
                    if (l.name !== p.name) l.name = p.name
                    if (p.image && l.image !== p.image) l.image = p.image
                    if (l.vatIncluded !== p.vatIncluded) l.vatIncluded = p.vatIncluded
                }
                seen.set(id, l)
                merged.push(l)
            }
            if (merged.length !== state.cart.length) state.cart = merged
        },
        clearCart(state) {
            state.cart = []
            state.voucher = null
        },
        setVoucher(state, action: PayloadAction<AppliedVoucher | null>) {
            state.voucher = action.payload
        },
        toggleWishlist(state, action: PayloadAction<ShopProduct>) {
            const exists = state.wishlist.some((p) => p.key === action.payload.key)
            state.wishlist = exists
                ? state.wishlist.filter((p) => p.key !== action.payload.key)
                : [...state.wishlist, action.payload]
        },
        removeFromWishlist(state, action: PayloadAction<string>) {
            state.wishlist = state.wishlist.filter((p) => p.key !== action.payload)
        },
    },
})

export const { addToCart, setCartQuantity, removeFromCart, syncCart, clearCart, setVoucher, toggleWishlist, removeFromWishlist } = shopSlice.actions

type WithShop = { shop?: ShopState }
export const selectCart = (s: WithShop) => s.shop?.cart ?? []
export const selectWishlist = (s: WithShop) => s.shop?.wishlist ?? []
export const selectCartCount = (s: WithShop) => selectCart(s).reduce((n, l) => n + l.quantity, 0)
export const selectCartSubtotal = (s: WithShop) => selectCart(s).reduce((n, l) => n + l.price * l.quantity, 0)
export const selectVoucher = (s: WithShop) => s.shop?.voucher ?? null
/** Subtotal minus the voucher discount (never below 0). */
export const selectCartTotal = (s: WithShop) => Math.max(0, selectCartSubtotal(s) - (selectVoucher(s)?.discount ?? 0))

export default shopSlice.reducer
