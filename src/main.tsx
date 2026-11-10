import React, { Suspense, lazy } from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
// Theme layer (dark mode, icon colours, corners), used by the store and the admin.
import './storeTheme.css'
import { Provider } from "react-redux";
import store from "./store";
import { loadStore } from "./config/store";
import { loadNavigation } from "./config/navigation";
import { loadTheme } from "./config/theme";

// admin.localhost (dev) / admin.<domain> (prod) serves the admin dashboard;
// every other host serves the storefront. Each is lazy-loaded so shoppers
// never download admin code (and the admin never loads storefront CSS).
const isAdmin = window.location.hostname.startsWith('admin.');
const Root = isAdmin ? lazy(() => import('./admin/AdminApp.tsx')) : lazy(() => import('./App.tsx'));

// Store settings (currency, name, maintenance) first, so prices never flash in the wrong currency;
// both wait for the theme (Admin → Content → Theme) so colours don't flash; the storefront
// also waits for its navbar settings so the bar doesn't jump.
Promise.all([loadStore(), isAdmin ? null : loadNavigation(), loadTheme()]).then(() => ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <Provider store={store}>
            <Suspense fallback={null}>
                <Root />
            </Suspense>
        </Provider>
    </React.StrictMode>
))
