import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getRequest, postRequest } from '../../config/axiosConfig';
import { useStore } from '../../config/store';
import type { RootState } from '../../store';
import { addToCart, clearCart, isCatalogLine, lineVariant, removeFromCart, selectCart, setCartQuantity } from '../../store/slices/shop.slice';
import { rememberOrder } from '../checkout/orderApi';
import ChatPanel, { type ChatMessage } from './ChatPanel';

/** Something the server asks the browser to do after a reply. */
type Action =
  | { type: 'cart.add'; item: { productId: number; variant?: string; quantity: number; name: string; price: number; image: string; vatIncluded: boolean } }
  | { type: 'cart.set'; productId: number; variant?: string; quantity: number }
  | { type: 'cart.clear' }
  | { type: 'order.placed'; orderNo: string; accessKey?: string; paymentMethod: string }
  | { type: 'navigate'; to: string; label: string };

interface Reply { reply: string; tools: string[]; actions: Action[] }

const KEYS = 'assistantOrderKeys';
const readKeys = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(KEYS) ?? '{}') as Record<string, string>; } catch { return {}; }
};
const saveKey = (orderNo: string, key: string) => {
  try { localStorage.setItem(KEYS, JSON.stringify({ ...readKeys(), [orderNo]: key })); } catch { /* storage unavailable */ }
};

/** Same cart key the product page uses, so lines merge. */
const cartKey = (productId: number, variant?: string) => (variant ? `p-${productId}-${variant}` : `p-${productId}`);

const TOOL_LABELS: Record<string, string> = {
  search_products: 'products',
  get_product: 'product details',
  list_categories: 'categories',
  view_cart: 'your cart',
  add_to_cart: 'cart',
  update_cart_item: 'cart',
  checkout_options: 'delivery & payment',
  place_order: 'order',
  pay_with_mpesa: 'M-Pesa',
  order_status: 'order status',
  my_orders: 'your orders',
  cancel_order: 'order',
  my_profile: 'your profile',
  check_stay_dates: 'availability',
  search_stays: 'places to stay',
  list_destinations: 'destinations',
  site_faqs: 'FAQs',
  open_page: 'page',
};

/** Storefront shopping assistant (shown when turned on in Settings → AI). */
export default function ShopAssistant() {
  const [available, setAvailable] = useState(false);
  /** Greeting and starter questions written for what this site is about (stays, shop…). */
  const [opening, setOpening] = useState<{ subtitle: string; greeting: string; suggestions: string[] } | null>(null);
  const store = useStore();
  const cart = useSelector(selectCart);
  const user = useSelector((s: RootState) => s.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const signedIn = !!user && 'id' in user && !!user.id;

  useEffect(() => {
    getRequest('assistant/status')
      .then((r: { available: boolean; subtitle?: string; greeting?: string; suggestions?: string[] }) => {
        setAvailable(r.available);
        setOpening(r.greeting ? { subtitle: r.subtitle ?? '', greeting: r.greeting, suggestions: r.suggestions ?? [] } : null);
      })
      .catch(() => setAvailable(false));
  }, [signedIn]);

  if (!available) return null;

  const apply = (actions: Action[]) => {
    const links: { to: string; label: string }[] = [];
    let current = cart;
    for (const a of actions) {
      if (a.type === 'cart.add') {
        const i = a.item;
        dispatch(addToCart({ key: cartKey(i.productId, i.variant), id: i.productId, name: i.variant ? `${i.name}` : i.name, price: i.price, image: i.image, vatIncluded: i.vatIncluded, variant: i.variant, quantity: i.quantity }));
        if (!links.some((l) => l.to === '/shopping')) links.push({ to: '/shopping', label: 'View cart' });
      } else if (a.type === 'cart.set') {
        const line = current.find((l) => isCatalogLine(l) && l.id === a.productId && (lineVariant(l) ?? '') === (a.variant ?? ''));
        if (line) {
          if (a.quantity > 0) dispatch(setCartQuantity({ key: line.key, quantity: a.quantity }));
          else dispatch(removeFromCart(line.key));
        }
      } else if (a.type === 'cart.clear') {
        dispatch(clearCart());
        current = [];
      } else if (a.type === 'order.placed') {
        if (a.accessKey) saveKey(a.orderNo, a.accessKey);
        rememberOrder({ orderNo: a.orderNo, accessKey: a.accessKey } as Parameters<typeof rememberOrder>[0]);
        const q = `order=${encodeURIComponent(a.orderNo)}${a.accessKey ? `&key=${a.accessKey}` : ''}`;
        links.push(a.paymentMethod === 'cod' ? { to: `/order/success?${q}`, label: `View ${a.orderNo}` } : { to: `/checkout/payment?${q}&method=${a.paymentMethod}`, label: 'Pay now' });
      } else if (a.type === 'navigate') {
        links.push({ to: a.to, label: a.label });
      }
    }
    return links;
  };

  const send = async (messages: ChatMessage[]) => {
    const r: Reply = await postRequest('assistant/chat', {
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      cart: cart.filter(isCatalogLine).map((l) => ({ productId: l.id, variant: lineVariant(l) || undefined, quantity: l.quantity })),
      orderKeys: readKeys(),
    });
    return { reply: r.reply, tools: r.tools, links: apply(r.actions ?? []) };
  };

  const first = signedIn && user && 'first_name' in user ? user.first_name : '';
  return (
    <ChatPanel
      title={`${store.storeName || 'Shop'} assistant`}
      subtitle={opening?.subtitle || 'Find products, order and track deliveries'}
      greeting={opening?.greeting || `Hi${first ? ` ${first}` : ''}! I can help you find products, check if they’re in stock, add them to your cart, check out and pay, and follow up on your orders.`}
      suggestions={opening?.suggestions.length ? opening.suggestions : [
        'What’s on offer today?',
        'Find me a phone under KSh 30,000',
        ...(signedIn ? ['Where is my last order?'] : ['How does delivery work?']),
        'What’s in my cart?',
      ]}
      storageKey="shop-assistant"
      toolLabels={TOOL_LABELS}
      onNavigate={(to) => navigate(to)}
      send={send}
    />
  );
}
