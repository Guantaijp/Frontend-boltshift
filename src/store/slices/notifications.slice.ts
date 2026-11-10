import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { deleteRequest, getRequest, postRequest } from '../../config/axiosConfig'
import { clearSession } from './auth.slice'

/** One in-app notification, as GET /api/notifications returns it. */
export interface AppNotification {
    id: string
    type: 'order' | 'payment' | 'promo' | 'account'
    title: string
    body: string
    /** Storefront path to open, e.g. /account/orders/ODR-0000000001. */
    link: string | null
    read: boolean
    created_at: string
}

interface Page { items: AppNotification[]; next_cursor: string | null; unread: number }

/**
 * The signed-in shopper's notifications, shared by the navbar bell and /account/notifications.
 * Loaded from the API (never persisted); `items` is the newest-first feed loaded so far.
 */
interface NotificationsState {
    items: AppNotification[]
    nextCursor: string | null
    unread: number
    status: 'idle' | 'loading' | 'ready' | 'error'
    loadingMore: boolean
}

const initialState: NotificationsState = { items: [], nextCursor: null, unread: 0, status: 'idle', loadingMore: false }

const PAGE = 20

const notificationsSlice = createSlice({
    name: 'notifications',
    initialState,
    reducers: {
        loading(state) {
            if (state.status !== 'ready') state.status = 'loading'
        },
        failed(state) {
            if (state.status !== 'ready') state.status = 'error'
        },
        /** First page: newest items replace the top; older ones already loaded are kept. */
        firstPage(state, action: PayloadAction<Page>) {
            const { items, next_cursor, unread } = action.payload
            const seen = new Set(items.map((n) => n.id))
            const oldest = items[items.length - 1]?.created_at
            const older = oldest ? state.items.filter((n) => !seen.has(n.id) && n.created_at < oldest) : []
            state.items = [...items, ...older]
            if (!older.length) state.nextCursor = next_cursor
            state.unread = unread
            state.status = 'ready'
        },
        loadingMore(state, action: PayloadAction<boolean>) {
            state.loadingMore = action.payload
        },
        nextPage(state, action: PayloadAction<Page>) {
            const seen = new Set(state.items.map((n) => n.id))
            state.items.push(...action.payload.items.filter((n) => !seen.has(n.id)))
            state.nextCursor = action.payload.next_cursor
            state.unread = action.payload.unread
            state.loadingMore = false
        },
        setUnread(state, action: PayloadAction<number>) {
            state.unread = action.payload
        },
        // Optimistic local changes; the thunks below confirm them with the API.
        setRead(state, action: PayloadAction<{ id: string; read: boolean }>) {
            const n = state.items.find((x) => x.id === action.payload.id)
            if (n && n.read !== action.payload.read) {
                n.read = action.payload.read
                state.unread = Math.max(0, state.unread + (action.payload.read ? -1 : 1))
            }
        },
        allRead(state) {
            state.items.forEach((n) => { n.read = true })
            state.unread = 0
        },
        removed(state, action: PayloadAction<string>) {
            const n = state.items.find((x) => x.id === action.payload)
            if (n && !n.read) state.unread = Math.max(0, state.unread - 1)
            state.items = state.items.filter((x) => x.id !== action.payload)
        },
    },
    extraReducers: (builder) => {
        // Signing out empties the inbox, so the next shopper on this browser never sees it.
        builder.addCase(clearSession, () => initialState)
    },
})

const a = notificationsSlice.actions
type Dispatch = (action: unknown) => unknown
type GetState = () => { notifications: NotificationsState }

/** Loads (or refreshes) the newest notifications. */
export const fetchNotifications = () => async (dispatch: Dispatch) => {
    dispatch(a.loading())
    try {
        dispatch(a.firstPage(await getRequest(`notifications?limit=${PAGE}`)))
    } catch {
        dispatch(a.failed())
    }
}

export const fetchMoreNotifications = () => async (dispatch: Dispatch, getState: GetState) => {
    const { nextCursor, loadingMore } = getState().notifications
    if (!nextCursor || loadingMore) return
    dispatch(a.loadingMore(true))
    try {
        dispatch(a.nextPage(await getRequest(`notifications?limit=${PAGE}&cursor=${encodeURIComponent(nextCursor)}`)))
    } catch (err) {
        dispatch(a.loadingMore(false))
        throw err
    }
}

/** Cheap poll: only reloads the list when the unread count changed. */
export const syncNotifications = () => async (dispatch: Dispatch, getState: GetState) => {
    const s = getState().notifications
    if (s.status !== 'ready') return dispatch(fetchNotifications())
    try {
        const { unread } = await getRequest('notifications/unread-count')
        if (unread !== s.unread) await dispatch(fetchNotifications())
    } catch { /* try again next time */ }
}

/** Optimistic: updates the UI at once, then puts it back if the API refuses. */
const optimistic = (apply: () => unknown, request: () => Promise<{ unread: number }>) =>
    async (dispatch: Dispatch) => {
        dispatch(apply())
        try {
            const res = await request()
            dispatch(a.setUnread(res.unread))
        } catch (err) {
            await dispatch(fetchNotifications())
            throw err
        }
    }

export const markRead = (id: string) =>
    optimistic(() => a.setRead({ id, read: true }), () => postRequest(`notifications/${id}/read`))
export const markUnread = (id: string) =>
    optimistic(() => a.setRead({ id, read: false }), () => postRequest(`notifications/${id}/unread`))
export const markAllRead = () =>
    optimistic(() => a.allRead(), () => postRequest('notifications/read-all'))
export const dismiss = (id: string) =>
    optimistic(() => a.removed(id), () => deleteRequest(`notifications/${id}`))

type WithNotifications = { notifications?: NotificationsState }
export const selectNotifications = (s: WithNotifications) => s.notifications?.items ?? []
export const selectUnreadCount = (s: WithNotifications) => s.notifications?.unread ?? 0
export const selectNotificationsState = (s: WithNotifications) => s.notifications ?? initialState

/** Where clicking a notification takes the shopper. */
export const notificationLink = (n: AppNotification) =>
    n.link || (n.type === 'order' || n.type === 'payment' ? '/account/orders' : n.type === 'promo' ? '/account/voucher' : '/account/settings')

export const notificationIcon: Record<AppNotification['type'], string> = { order: '📦', payment: '💳', promo: '🏷️', account: '🔒' }

/** "Just now", "5 min ago", "3 hours ago", "Yesterday", "4 days ago", then a date. */
export function timeAgo(iso: string, now = Date.now()) {
    const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
    if (s < 60) return 'Just now'
    const m = Math.round(s / 60)
    if (m < 60) return `${m} min ago`
    const h = Math.round(m / 60)
    if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
    const d = Math.round(h / 24)
    if (d === 1) return 'Yesterday'
    if (d < 7) return `${d} days ago`
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d > 300 ? 'numeric' : undefined })
}

export default notificationsSlice.reducer
