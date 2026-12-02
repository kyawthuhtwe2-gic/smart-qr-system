# DoS / DDoS Protection

Layered, app-level protection. It reduces abuse and resource exhaustion. It does **not** stop volumetric DDoS (see [Limitations](#limitations)).

## Implemented protections

| Layer | Protection | Where |
|---|---|---|
| Laravel | Named rate limiters, 429 JSON | `config/rate_limits.php`, `AppServiceProvider::configureRateLimiting()`, `routes/api.php` |
| Laravel | Uniform 429 body + `Retry-After` | `bootstrap/app.php` |
| Laravel | Trusted-proxy support (real client IP) | `bootstrap/app.php`, `TRUSTED_PROXIES` |
| Laravel | `page` capped at 10000, `per_page` max 100, search max length | `Http/Requests/*/Index*Request.php` |
| Laravel | Image upload max 2 MB and 6000x6000 px | Store/Update item + shop settings requests |
| Nginx | Request-rate, connection limits, body size, timeouts | `frontend/nginx.conf`, `frontend/proxy_api.inc` |
| Compose | Redis for shared counters, multi-worker PHP server | `docker-compose.yml`, `backend/docker-entrypoint.sh` |

Existing protections kept: validated/whitelisted sort columns, escaped `LIKE` terms, server-generated upload names, QR token checks, generic 5xx messages.

## Rate limits (per minute)

| Limiter | Default | Key | Applied to |
|---|---|---|---|
| `global` | 600 | IP | all `/api/v1` |
| `api` | 240 | user id (IP fallback) | all authenticated routes |
| `login` | 5 and 20 | IP+email hash; IP | `POST auth/login` |
| `password-reset` | 5 | IP | forgot/reset password |
| `public-menu` | 120 | IP | public menu, branding |
| `uploads` | 20 | user id | `POST/PUT/PATCH items`, `PUT settings/shop` |
| `heavy` | 60 | user id | dashboard, QR show/print/download |
| (existing) | 30 | user id | QR regenerate |

Limiters stack: an upload request counts against `global`, `api` and `uploads`.

Exceeded response (HTTP 429, with `Retry-After`):

```json
{"success": false, "message": "Too many requests", "errors": {}}
```

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `RATE_LIMIT_GLOBAL` / `_API` / `_LOGIN` / `_LOGIN_PER_IP` / `_PASSWORD_RESET` / `_PUBLIC_MENU` / `_UPLOADS` / `_HEAVY` | see table | Per-minute limits |
| `RATE_LIMIT_STORE` | empty (default cache store) | Set `redis` for shared counters. Compose defaults to `redis` |
| `TRUSTED_PROXIES` | empty | Comma list of proxy IPs/CIDRs, or `*` only if the app is reachable solely through the proxy |
| `PHP_CLI_SERVER_WORKERS` | 4 | Concurrent PHP workers (`php artisan serve`) |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` | `redis` / 6379 / none | Redis connection |

Do not commit real values; `.env` is git-ignored.

## Redis

Compose adds a `redis:7-alpine` service (128 MB cap, no persistence; counters are disposable) and the backend image installs `phpredis`. Local non-Docker use: install phpredis, run Redis, set `RATE_LIMIT_STORE=redis` and `REDIS_HOST`.

Without Redis, counters live in the default cache store (`file` locally). With several app instances, that gives each instance its own counter, so effective limits multiply. Use Redis for any multi-instance deployment. In production, set a Redis password and keep Redis off public networks.

If Redis is down, throttled requests error (fail closed, 500). Monitor it.

## Nginx

`frontend/nginx.conf` serves the SPA and defines an `/api/` and `/storage/` proxy to `backend:8000`:

- `limit_req`: general 10 r/s (burst 20), login 10 r/m (burst 5), public 5 r/s (burst 20), 429 JSON.
- `limit_conn`: 30 per IP.
- Body: 64 KB default, 3 MB on item and settings routes.
- Timeouts: client header 10 s, body 15 s, proxy connect 5 s, read/send 30 s.
- `X-Forwarded-For` is set to `$remote_addr` (overwritten, not appended) so clients cannot spoof their IP.

**Important:** the default `VITE_API_URL` is `http://localhost:8000/api/v1`, i.e. the browser calls the backend directly and bypasses nginx. To put nginx in front, build with `VITE_API_URL=/api/v1`, set `TRUSTED_PROXIES` to the frontend container's network (or `*` if port 8000 is no longer published), and remove the `8000:8000` port mapping. Behind a CDN/LB, add `set_real_ip_from <ranges>; real_ip_header X-Forwarded-For;`.

## Resource exhaustion notes

- The admin list endpoints are bounded (`per_page` <= 100, `page` <= 10000, search <= 50-100 chars).
- Public `items` search uses `LIKE '%term%'` on `name`/`description`: cannot use an index. Bounded by the 120/min IP limit and the 100-char cap. Consider full-text search if the catalog grows.
- `php artisan serve` is a development server. For production use PHP-FPM + nginx (see checklist).

## Testing

```
cd backend
php vendor/bin/phpunit --testsuite Feature
php vendor/bin/phpunit tests/Feature/Security
# Redis cross-instance test (needs phpredis + reachable Redis):
RUN_REDIS_TESTS=1 RATE_LIMIT_STORE=redis php vendor/bin/phpunit --filter redis_backed
```

Tests use the array cache (`phpunit.xml`), so the Redis test is skipped by default. The sqlite PHP extension is required (`pdo_sqlite`).

Manual nginx check: `docker compose build frontend && docker compose run --rm frontend nginx -t`, then hammer `POST /api/v1/auth/login` and expect 429.

## Production deployment checklist

- [ ] Put the app behind a CDN/WAF (Cloudflare, AWS Shield/WAF, etc.) for volumetric protection.
- [ ] Do not publish backend port 8000 publicly; only the proxy.
- [ ] Set `APP_ENV=production`, `APP_DEBUG=false`, real `APP_KEY`.
- [ ] `RATE_LIMIT_STORE=redis`, Redis password set, private network only.
- [ ] Set `TRUSTED_PROXIES` to exact proxy ranges; verify `$request->ip()` is the client's.
- [ ] Rotate DB credentials if `backend/.env` was ever shared; keep it out of images and git.
- [ ] Run PHP-FPM (not `artisan serve`); tune `pm.max_children` to RAM.
- [ ] Enable TLS at the edge; set `SANCTUM_TOKEN_EXPIRATION`.
- [ ] Run `php artisan config:cache route:cache`.
- [ ] Set DB `max_connections` >= workers x instances; add connection pooling if needed.
- [ ] Alert on 429 and 5xx rates, Redis availability.
- [ ] Tune limits to real traffic (a shared café Wi-Fi shares one IP: raise `RATE_LIMIT_PUBLIC_MENU` if customers get 429).

## Limitations

- Application and single-host nginx limits cannot absorb volumetric (L3/L4) floods; the network link saturates first.
- IP-based limits are weak against botnets with many IPs and unfair to many users behind one NAT.
- Rate limiting runs after PHP boots, so each rejected request still costs some CPU. Nginx limits are cheaper; the CDN is cheapest.
- Per-minute windows allow bursts at window edges.
- Login limiting also enables lockout of a victim's email from the attacker's IP only (keyed IP+email), not globally.
