import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { Agent } from 'node:https'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    // Reads .env, .env.local, .env.[mode] (and real environment variables, which win).
    const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
    const target = env.VITE_API_PROXY_TARGET || 'http://localhost:3000';
    const remote = !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(target);

    return {
        plugins: [react()],
        server: {
            // The NestJS API (backend/) runs on :3000. Proxying /api keeps every request
            // same-origin, so the httpOnly refresh-token cookies work on both
            // localhost:5173 (storefront) and admin.localhost:5173 (admin).
            // Set VITE_API_PROXY_TARGET (e.g. in .env.local) to use a backend elsewhere, such as an ngrok tunnel.
            proxy: {
                '/api': {
                    target,
                    xfwd: true,
                    // A remote host (ngrok) routes by Host header and serves a browser warning page
                    // unless this header is sent. A fresh connection per request: ngrok drops idle
                    // keep-alive sockets, and reusing one fails the request with an empty 500.
                    ...(remote && {
                        changeOrigin: true,
                        secure: true,
                        headers: { 'ngrok-skip-browser-warning': '1' },
                        agent: new Agent({ keepAlive: false }),
                    }),
                },
            },
        },
    };
})
