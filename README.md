# DCPCoreXWeb

React and TypeScript web application for DCPCoreX. The first Core Application feature is User Management. It contains the routed UserList and a shared New/Edit/View UserEdit dialog. Roles, Access Models and individual dashboard pages are outside this delivery.

## Development

Use Node.js 24 and pnpm 11 with the checked-in lockfile.

```powershell
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Start Vite on loopback port 5174 and use the existing React HTTPS URL for the browser. NGINX serves development assets from Vite and sends browser API requests to WebApplication. The Vite listener itself returns 404 for API requests. Set the existing signed owner keys as described in the DCPCoreX Development service setup before switching the browser ingress.

React uses `GET /api/session`, `POST /api/session/login`, and `POST /api/session/logout`. WebApplication owns the browser session and uses CoreService credential and OTP operations for sign-in. WebApplication sessions are held in memory, so restarting it requires another sign-in.

The UI follows the official shadcn Vite setup. The centered auth card follows `login-01` and the icon rail follows `sidebar-07`, composed around the DCP navigation graph, routing and session contracts. `components.json` configures shadcn, and `src/styles/theme.css` owns the brand, hover, selected-row, chart and focus colors. Existing image folders are in `public/images`.

## Ownership

- `src/app` owns routing, authentication, menu composition, and preferences.
- `src/shared` owns typed transport, common contracts, globalization, form state, validation, logging, dialogs, toasts, error boundaries and reusable UI.
- `src/common-pages` owns Login, Reset Password, Change Password, MainPage, Profile, Preferences, Sessions, Contact, Licence, About and fallback screens.
- `src/modules/core/users` owns UserList, UserEdit, their domain fields, grants and API operations.
- Reusable dashboard and workflow controls are in `src/shared/ui`. No dashboard domain routes are registered.

The first Core localization files are a checksum-pinned snapshot of the current canonical DCPCoreX JSON files. To refresh them, use the published Core artifact and its manifest with `pnpm resources:import <extracted-core-directory> <pinned-manifest>`. The importer checks the pinned SHA-256 values. Site-specific UI strings are owned under `src/locales/ui`.

## HTTPS with the existing certificate

```powershell
$env:DCP_API_UPSTREAM = 'http://127.0.0.1:9100'
$env:DCP_NGINX_MIME = 'C:/path/to/nginx/conf/mime.types'
pnpm build
pnpm https:configure
```

For Vite development, start the server with `pnpm dev --host 127.0.0.1 --port 5174 --strictPort` and set `DCP_VITE_DEV=1`, `DCP_NGINX_BIND=127.0.0.1`, `DCP_HTTPS_PORT=18443`, and `DCP_WEB_HOST_CERT` before running `pnpm https:configure`. Use the generated NGINX configuration at `https://dcpcore.com:18443`. The generator pins the Vite inline bootstrap scripts in the Content Security Policy. Regenerate the configuration when the Vite bootstrap changes. In VS Code, select **DCPCoreXWeb (Integrated Browser)** and press F5. The launch task starts Vite, starts or reuses the React NGINX site using `.local/nginx.conf`, and waits for the HTTPS login page before opening the browser. It finds `nginx.exe` on PATH or in the local development installation. Set `DCP_NGINX_EXE` if NGINX is installed elsewhere. NGINX remains available for the next debug session. Start WebApplication and CoreService separately for sign-in and API access.

The generated `.local/nginx.conf` references the existing `dcpcore.crt` and `dcpcore.key` in place. With `DCP_NGINX_BIND=127.0.0.1`, it defaults to HTTPS on port 18443 and ignores `DCP_HTTP_PORT`. Without that loopback binding, it defaults to `dcpcore.com` on ports 80/443 with HTTP redirected to HTTPS. Override with `DCP_HTTPS_HOST`, `DCP_HTTP_PORT`, `DCP_HTTPS_PORT`, `DCP_TLS_CERT`, and `DCP_TLS_KEY` as needed. The supplied hostname must match the certificate. Run NGINX syntax validation with `nginx -t -c C:/Work/DCPCoreXWeb/.local/nginx.conf` under the intended NGINX prefix, then deploy under that prefix. Configure DNS and browser trust using the owning environment. The certificate key is never copied into the app or served from `dist`.

The HTTPS host serves the built SPA, applies security headers, and proxies the same-origin `/api` boundary. The upstream must be the browser facade, which owns the cookie, CSRF enforcement, actor and tenant authorization, session deadlines, and revocation. Keep any direct bearer service outside the browser surface.

## Verification

Build before calling `pnpm test:browser`. Use `DCP_BROWSER_CHANNEL=msedge` to select an installed Edge browser, or install the default Playwright browser in the test environment. `DCP_FIXTURE_PORT` overrides the loopback fixture port. Fixture tests exercise real components and routing with temporary browser interception. Setting `DCP_TEST_BASE_URL` to a dedicated HTTPS test deployment selects the separate live suite. Keep authenticated test data isolated and use dedicated approved identities for manual/live authorization acceptance. Browser trace, screenshot and video capture are off by default to avoid retaining typed credentials or user data.

## Integration decisions and release checks

- Verify live React sign-in against the running Core Service. The fixture suite exercises the React UI with temporary browser interception.
- Browser password recovery is unavailable. Before enabling it, the browser facade must verify a short-lived, single-use proof of mailbox ownership before changing a password. Keep the legacy email-only reset action outside the browser surface.
- UserList exports the currently displayed page and requires the explicit `WebExportUsers` grant. The reviewed seed did not define that grant. Align that action with the backend authorization catalog before live export acceptance. The PDF export is a raster table so Turkish characters retain their appearance.
- Remember Me is omitted until a supported browser-session preference exists. No credential storage is used.
- The current backend views expose audit actor IDs in UserEdit. Display names and the richer legacy application metadata require approved public projections. The current About page shows the frontend version.
- Certificate and key validation does not establish deployed routing. Verify the NGINX host, trusted TLS, facade, and authenticated operation/tenant tests before release.

To use DCPCore.WebApplication at the existing React HTTPS URL, set `DCP_WEB_HOST_CERT` to the PEM-encoded public localhost certificate used by WebApplication and regenerate the NGINX configuration. NGINX keeps serving the React build, proxies browser APIs to WebApplication over HTTPS on port 54343, and routes direct bearer requests through the existing service map. Set `WebHost__Origin` to the public React origin, including a nondefault port, `WebHost__ReactRoot` to this repository's `dist` folder, and `WebHost__CoreService` to the local CoreService origin. Supply `WebHost__CoreBrowserContextKey` to both .NET processes through their protected configuration for the additional forwarded CoreService routes. Run WebApplication with its ReactViaNginx launch profile for the local URL on port 18443. CoreService retains its legacy browser endpoints for existing callers, and the installed backend NGINX gateway retains its existing service routes. Existing CoreService browser sessions require a fresh sign-in at the React URL after the cutover.
