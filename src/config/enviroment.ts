// environment.ts
/**
 * Base URL of the NestJS API. Defaults to "/api/", which the Vite dev server
 * proxies to http://localhost:3000. In production, serve the API on the same
 * site (e.g. /api on the same host, or api.<domain>) and set VITE_API_URL.
 */
export const apiEndpoint: string = import.meta.env.VITE_API_URL ?? '/api/';
