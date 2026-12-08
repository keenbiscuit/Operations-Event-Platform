# Operations Event Platform dashboard

React, TypeScript, Vite, and Tailwind CSS frontend for the tenant-scoped Spring Boot API.

## Local setup

1. Start PostgreSQL and the Spring Boot API. The backend must have OIDC_ISSUER_URI set to the same issuer used below.
2. Copy .env.example to .env.local.
3. Set VITE_OIDC_AUTHORITY and VITE_OIDC_CLIENT_ID for a public single-page application client at your OIDC provider. Do not add a client secret.
4. Register http://localhost:5173/ as the redirect and post-logout URI. Allow the local browser origin in the provider.
5. Ensure the signed-in user's exact OIDC sub claim is mapped to a local user and organization membership in the backend database.
6. Install packages and run the Vite server:

   npm install

   npm run dev

Vite proxies /api requests to VITE_API_PROXY_TARGET (default http://localhost:8080), so local browser requests stay same-origin and do not require backend CORS configuration.

## Scripts

- npm run dev starts the development server on http://localhost:5173.
- npm run lint runs ESLint.
- npm run build type-checks TypeScript and creates the production bundle in dist/.

## Authentication and tenant boundary

The browser uses the OIDC authorization-code flow with PKCE through react-oidc-context and oidc-client-ts. OIDC state is kept in the browser session store. The access token is sent as a bearer token to the API. The frontend does not send a tenant identifier; the backend resolves the authenticated subject and scopes each query to its organization memberships.

For deployment, serve the frontend and API behind the same origin/reverse proxy, or configure an explicit API base URL and matching CORS policy at the API. Never embed a client secret or production credential in a VITE_ variable; these values are bundled into browser code.
