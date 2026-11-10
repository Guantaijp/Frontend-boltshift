import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ChatPanel, { type ChatMessage } from '../components/assistant/ChatPanel';
import { adminClient as client, data } from './api';
import { useAdmin } from './auth';

const TOOL_LABELS: Record<string, string> = {
  search_products: 'products',
  get_product: 'product details',
  search_orders: 'orders',
  get_order: 'order details',
  bookings: 'bookings',
  sales_report: 'sales report',
  search_customers: 'customers',
  get_customer: 'customer details',
  returns: 'returns',
  needs_attention: 'to-do overview',
  ai_usage: 'AI usage',
};

/** Admin chat assistant: answers with the signed-in staff member's own permissions. */
export default function AdminAssistant() {
  const { user, can } = useAdmin();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let live = true;
    data(client.get<{ available: boolean }>('admin/assistant/status'))
      .then((r) => live && setAvailable(r.available))
      .catch(() => live && setAvailable(false));
    return () => { live = false; };
  }, [pathname === '/settings']); // eslint-disable-line react-hooks/exhaustive-deps

  const suggestions = useMemo(() => [
    ...(can('dashboard') ? ['What needs my attention today?'] : []),
    ...(can('reports') ? ['How are sales this month compared to last month?'] : []),
    ...(can('orders') ? ['Which orders are waiting to be packed?'] : []),
    ...(can('products') || can('inventory') ? ['Which products are low on stock?'] : []),
    ...(can('customers') ? ['Who are my top 5 customers?'] : []),
    'What can I do with my role?',
  ].slice(0, 5), [can]);

  if (!available || !user) return null;

  return (
    <ChatPanel
      title="Admin assistant"
      subtitle={`Answers with your access · ${user.roleName ?? 'Staff'}`}
      greeting={`Hi ${user.name?.split(' ')[0] ?? ''}! Ask me about products, orders, bookings, customers or sales. I can only see what your role allows, and I only read — I don’t change anything.`}
      suggestions={suggestions}
      storageKey={`admin-assistant:${user.id}`}
      toolLabels={TOOL_LABELS}
      // Pages with a fixed save bar at the bottom.
      launcherClass={/^\/(settings|products\/)/.test(pathname) ? '!bottom-24' : ''}
      onNavigate={(to) => navigate(to)}
      send={(messages: ChatMessage[]) =>
        data(client.post<{ reply: string; tools: string[] }>('admin/assistant/chat', { messages: messages.map((m) => ({ role: m.role, content: m.content })) }))}
    />
  );
}
