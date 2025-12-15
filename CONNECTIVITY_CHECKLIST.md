# Connectivity & CORS Checklist — Environment Impact Analyzer

This document helps diagnose and fix frontend ↔ backend connectivity problems (CORS, cookies, 502/504, network errors).

Important concepts:
- Browser enforces CORS for cross-origin requests. For authenticated cookie flows you must allow credentials and set proper SameSite values.
- Use `withCredentials: true` on the client when you rely on cookies (sessionid).
- For token-based auth (JWT) prefer Authorization: Bearer and avoid cookie/CORS complexity.

Quick endpoints added to backend (use these first to validate connectivity):
- `GET /api/health` — returns `{status: "ok", time, version}` (200 if server reachable).
- `GET /api/auth/status` — returns `{ authenticated: true/false, user?: { id, username, email } }`.
- `GET /api/debug/info` — admin-only; returns sanitized config and DB health.

Local debugging checklist

1) Confirm backend running

PowerShell (from `backend`):
```powershell
python manage.py runserver 0.0.0.0:8000
```
Expect: server starts without errors and listens on port `8000`.

2) Confirm health endpoint reachable from backend host

PowerShell (backend machine):
```powershell
curl http://127.0.0.1:8000/api/health
```
Expect: HTTP 200 with JSON { status: "ok", time: ..., version: ... }.

3) Confirm browser can reach backend (avoid CORS yet)
- From the machine running the browser, try the same curl using the host the browser will use:
```powershell
curl http://127.0.0.1:8000/api/health
```
If this fails, fix server binding / firewall.

4) Check frontend dev server & proxy
- If using CRA with `proxy` in `package.json`, the dev server proxies `/api` to backend to avoid CORS in development. Confirm `package.json` has:
```json
"proxy": "http://localhost:8000"
```
- Alternatively, set `REACT_APP_API_URL` to a full URL (including scheme and port) and the frontend will perform cross-origin requests.

5) Test from browser / app
- Open dev console (F12) → Network tab.
- Load the app and inspect requests to `/api/health` or `/api/auth/status`.
- If request shows CORS error in console (blocked by CORS), note the request/response headers.

6) If CORS errors: inspect response headers from backend
- Required headers when sending cookies:
  - `Access-Control-Allow-Origin` must be exactly the requesting origin (cannot be `*` when credentials are used).
  - `Access-Control-Allow-Credentials: true`
  - `Access-Control-Allow-Methods` should include the method used.
  - `Access-Control-Allow-Headers` should include `Content-Type`, `Authorization`, `X-CSRFToken` as needed.

7) Verify cookie/CSRF settings (cookie-based session auth)
- Ensure client uses `withCredentials: true`.
- Ensure backend has `CORS_ALLOW_CREDENTIALS = True` and `CSRF_TRUSTED_ORIGINS` includes the frontend origin with scheme (e.g. `http://localhost:3000`).
- For production, set `SESSION_COOKIE_SECURE = True`, `CSRF_COOKIE_SECURE = True`, and `SameSite=Lax` or `None` depending on cross-site usage. If `SameSite=None` then `Secure` must be True (HTTPS required).

8) Quick curl test with cookies (simulate frontend credentials)
- First, log in using curl and capture cookies (example for session-based login):
```powershell
curl -i -c cookies.txt -X POST http://127.0.0.1:8000/api/auth/login/ -H "Content-Type: application/json" -d '{"username":"user","password":"pass"}'
```
- Then call an authenticated endpoint using stored cookie:
```powershell
curl -i -b cookies.txt http://127.0.0.1:8000/api/auth/status/
```
If this succeeds but the browser fails, the issue is CORS/cookie policy in the browser.

Deployed troubleshooting (production)

1) Confirm DNS, TLS, and load balancer
- Confirm DNS resolves to the correct host.
- Confirm TLS cert is valid and serves pages (use `curl -v https://app.example.com/api/health`).
- If behind a load balancer (ALB/NGINX), check that the LB forwards `Origin`, `Host`, and `X-Forwarded-Proto` headers.
- If your frontend and API are on different domains, ensure backend responds with `Access-Control-Allow-Origin` matching the frontend origin.

2) Check reverse proxy / gateway timeouts (502/504s)
- 502 often indicates a broken backend upstream (app crashed or socket mismatch).
- 504 indicates backend timed out. Increase upstream timeouts or optimize backend endpoints.
- Check proxy logs (Nginx/Traefik/ALB) to see upstream health and errors.

3) Check server logs
- Backend logs (Django): `backend/logs/django.log` contains CSRF and app logs.
- Proxy logs: Nginx/Load Balancer logs.
- Browser console network traces to see CORS/OPTIONS preflight responses.

4) Preflight / OPTIONS
- For `Content-Type: multipart/form-data` or custom headers, browsers send an OPTIONS preflight. Ensure upstream responds to OPTIONS with 200 and proper CORS headers.

Common fixes summary
- For cookie-based auth: client `withCredentials: true`, backend `CORS_ALLOW_CREDENTIALS = True`, `Access-Control-Allow-Origin` must be the exact origin (not `*`) and include scheme.
- For JWT auth: send Authorization header (`Bearer <token>`) and avoid cookie settings.
- For deployed cross-origin with cookies: set `SameSite=None` and `Secure=True` on cookies and serve via HTTPS.

Useful commands
- Tail backend logs (PowerShell):
```powershell
Get-Content .\backend\logs\django.log -Wait -Tail 200
```
- Quick health check:
```powershell
curl -v http://127.0.0.1:8000/api/health
curl -v -H "Origin: http://localhost:3000" http://127.0.0.1:8000/api/health
```
- Options/preflight debug:
```powershell
curl -v -X OPTIONS http://127.0.0.1:8000/api/recommendations/analyze-pdf/ -H "Origin: http://localhost:3000" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
```

If you want, I can:
- Re-run the dev servers and reproduce requests here.
- Add a small test page that runs requests and prints response headers for local debugging.

---
Change log: added backend endpoints `/api/health`, `/api/auth/status`, `/api/debug/info` (admin only) and updated frontend axios to send credentials by default. Follow the checklist above to debug remaining connectivity issues.
