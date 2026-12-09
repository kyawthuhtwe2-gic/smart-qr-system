# Smart QR System: Backend

Laravel 13 API (PHP 8.4+, Sanctum, PostgreSQL). See the [root README](../README.md) for the full system.

## Run

```bash
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed       # admin user, shop, sample data
php artisan storage:link
php artisan serve --port=8000
php artisan test
```

Or use `run.bat backend` from the repo root. Configuration is in `backend/.env`, see the root README.

## API

Base path `/api/v1`. Routes are in `routes/api.php`. Admin routes need a Sanctum token.

Settings:

| Method | Path | Purpose |
|---|---|---|
| GET, PUT | `/settings/shop` | Read and update Settings |
| GET | `/settings/shop/logo` | Streams the logo file through the API with CORS headers. Used by the frontend business card export. Returns 404 when no logo exists. |
| GET | `/settings/package` | Read the active shop package and its features |
| POST | `/settings/package/activate` | Activate Double Gold using the server-configured product key |

The full route list is in the root README, or run `php artisan route:list`.

Double Gold reporting endpoints are under `/reports` and require both an admin
user and a shop package that enables reports. They provide date-filtered
financial, sales, product, category, cash, invoice, and refund data, with PDF
and Excel downloads from `/reports/export`.

Set `PRODUCT_KEY` in `backend/.env` to the product key that admins can enter
under Settings > Package. The key is validated server-side and is never sent
from the server to the frontend or stored in the database; the submitted key
is used only for comparison.

## Structure

```
app/
├── Http/Controllers/Api/V1/   thin controllers
├── Http/Requests/             validation
├── Http/Resources/            JSON shapes
├── Services/                  business logic (ShopSettingsService, ImageService, QR)
├── Models/
└── Support/ApiResponse.php    consistent success, paginated and error responses
```

Responses use `{ success, message, data }` and `{ success: false, message, errors }`.

## CORS

Allowed origins come from `CORS_ALLOWED_ORIGINS` (falls back to `FRONTEND_URL`). Files under `/storage` do not send CORS headers, which is why the logo is also served from `/settings/shop/logo`.
