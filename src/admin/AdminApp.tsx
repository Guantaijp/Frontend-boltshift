import { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AdminAuthProvider } from './auth';
import AdminLayout, { NotFound, RequireArea } from './AdminLayout';
import { CustomerDetail, CustomersList } from './pages/Customers';
import Payments from './pages/Payments';
import Sellers from './pages/Sellers';
import { FlashDeals, HomepageManager, Vouchers } from './pages/Marketing';
import Content from './pages/Content';
import Reports from './pages/Reports';
import Staff from './pages/Staff';
import Settings from './pages/Settings';
import { Area } from './data';
import AdminLogin from './pages/Login';
import AcceptInvite from './pages/AcceptInvite';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductForm from './pages/ProductForm';
import Categories from './pages/Categories';
import Inventory from './pages/Inventory';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Bookings from './pages/Bookings';
import Returns from './pages/Returns';

/** Re-mount the form when moving between products so its state resets. */
function ProductFormRoute() {
  const { id } = useParams();
  return <ProductForm key={id} />;
}

const guard = (area: Area, el: ReactNode) => <RequireArea area={area}>{el}</RequireArea>;

/** Admin dashboard, served on the admin.* subdomain (e.g. admin.localhost:5173). */
export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AdminLogin />} />
          <Route path="/accept-invite" element={<AcceptInvite />} />
          <Route element={<AdminLayout />}>
            <Route index element={guard('dashboard', <Dashboard />)} />
            <Route path="products" element={guard('products', <Products />)} />
            <Route path="products/new" element={guard('products', <ProductForm />)} />
            <Route path="products/:id" element={guard('products', <ProductFormRoute />)} />
            <Route path="categories" element={guard('categories', <Categories />)} />
            <Route path="inventory" element={guard('inventory', <Inventory />)} />
            <Route path="orders" element={guard('orders', <Orders />)} />
            <Route path="orders/:id" element={guard('orders', <OrderDetail />)} />
            <Route path="bookings" element={guard('orders', <Bookings />)} />
            <Route path="returns" element={guard('returns', <Returns />)} />
            <Route path="customers" element={guard('customers', <CustomersList />)} />
            <Route path="customers/:id" element={guard('customers', <CustomerDetail />)} />
            <Route path="payments" element={guard('payments', <Payments />)} />
            <Route path="sellers" element={guard('sellers', <Sellers />)} />
            <Route path="marketing" element={<Navigate to="/marketing/vouchers" replace />} />
            <Route path="marketing/vouchers" element={guard('marketing', <Vouchers />)} />
            <Route path="marketing/flash-deals" element={guard('marketing', <FlashDeals />)} />
            <Route path="marketing/homepage" element={guard('marketing', <HomepageManager />)} />
            <Route path="content" element={guard('content', <Content />)} />
            <Route path="reports" element={guard('reports', <Reports />)} />
            <Route path="staff" element={guard('staff', <Staff />)} />
            <Route path="settings" element={guard('settings', <Settings />)} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AdminAuthProvider>
  );
}
