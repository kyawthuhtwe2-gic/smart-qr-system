# Smart QR System

A QR-code for shops. Every table gets its own QR code. Customers scan it and browse the shop menu on their phone. Admins manage the menu, tables and the look of the customer page.

## Contents

- [User guide](USER_GUIDE.md)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start (Docker)](#quick-start-docker)
- [Local development](#local-development)
- [Configuration](#configuration)
- [Project structure](#project-structure)
- [API](#api)
- [Troubleshooting](#troubleshooting)

## Features

**Customers**
- Scan table QR code, open the menu directly.
- Search items, jump between categories.
- Menu follows the shop design, colors and light or dark theme.

**Admin**
- Dashboard with shop overview.
- Categories: create, edit, reorder.
- Items: create, edit, set availability, mark featured.
- QR Codes (one per table, counter or shelf): create, edit, change status, preview, print, download, regenerate.
- Settings, in three tabs:
  - **Profile**: shop name, description, logo, address (3 lines), phone, currency, shop active.
  - **Business card**: two-sided 3.5 × 2 in card (300 DPI) built from Settings with a real menu QR code. Editable colors with Save and Reset, print, and PNG download with optional 0.125 in bleed.
  - **Customize**: design (Modern Grid, List View, Modern Showcase), colors, font and card style. Live preview in Mobile, Tablet and Desktop device frames.
- Secure login, password reset.
- Responsive admin UI for phone, tablet and desktop.

**Double Gold**
- Gold features plus sales/POS, payment and refund history, invoices, and date-filtered reports.
- Reporting includes sales and cash summaries, invoice payment status, product/category performance, and PDF/Excel exports.
- Double Gold routes and API features are package-restricted; Gold shops retain the existing Gold interface.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Laravel 13, PHP 8.4+, Sanctum, simple-qrcode |
| Frontend | React 19, Vite 8, React Router 7, Bootstrap 5, lucide-react |
| Database | PostgreSQL 17 |
| Deployment | Docker Compose (PostgreSQL, backend, nginx frontend) |

## Quick start (Docker)

Needs Docker Desktop.

1. Create `backend/.env` and `frontend/.env`. See [Configuration](#configuration).
2. Start everything:

   ```bat
   dockerwithrun.bat detach
   ```

3. Seed admin user, shop, sample categories, items and tables:

   ```bat
   initialize.bat
   ```

4. Open the app:

   | Service | URL |
   |---|---|
   | Frontend | http://localhost:5173 |
   | Backend API | http://localhost:8000/api/v1 |

Log in to `/main-admin/login` with `MAIN_ADMIN_EMAIL` and `MAIN_ADMIN_PASSWORD` from `backend/.env`, then create Shop Admin accounts under Shop Admins.

**Other Docker commands**

| Command | Effect |
|---|---|
| `dockerwithrun.bat` | Build and start, foreground logs |
| `dockerwithrun.bat logs` | Follow logs |
| `dockerwithrun.bat stop` | Stop containers |
| `dockerwithrun.bat down` | Remove containers, keep database |
| `dockerwithrun.bat reset` | Remove containers and volumes. **Deletes all data.** |

The Docker frontend is a prebuilt nginx image with no hot reload. After a frontend code change, run `docker compose up --build frontend`.

## Local development

Needs PHP 8.4.1+, Composer, Node.js 22+ and a running PostgreSQL 17 with database `smart_qr_menu`.

```bat
run.bat              :: backend and frontend in two windows
run.bat backend      :: backend only, http://localhost:8000
run.bat frontend     :: frontend only, http://localhost:5173
```

`run.bat backend` checks the PHP version, installs Composer packages, generates `APP_KEY`, links storage, runs migrations and serves the API. `run.bat frontend` installs npm packages and starts Vite with hot reload.

Create the Main Admin account (set MAIN_ADMIN_EMAIL and MAIN_ADMIN_PASSWORD in `backend/.env` first; no sample data is seeded):

```bash
cd backend
php artisan db:seed
```

Useful commands:

```bash
# backend
php artisan migrate
php artisan test

# frontend
npm run build
npm run lint
```

## Configuration

There is no `.env.example`. Create the files below.

**`backend/.env`**

```env
APP_URL=http://localhost:8000
APP_KEY=                         # php artisan key:generate

DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=smart_qr_menu
DB_USERNAME=postgres
DB_PASSWORD=your_db_password

FRONTEND_URL=http://localhost:5173
SANCTUM_STATEFUL_DOMAINS=localhost:5173
SANCTUM_TOKEN_EXPIRATION=1440
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

MAIN_ADMIN_EMAIL=main-admin@example.com
MAIN_ADMIN_PASSWORD=choose_a_strong_password
```

`MAIN_ADMIN_PASSWORD` is required. If blank, the seeder does not create the Main Admin. An existing Main Admin is never changed.
Packages (Gold / Double Gold) are assigned by the Main Admin. The sales tax rate is set per shop in Settings > Profile.

**`frontend/.env`**

```env
VITE_API_URL=http://localhost:8000/api/v1

# Optional: rows per page
VITE_TABLES_PAGE_SIZE=6
VITE_CATEGORIES_PAGE_SIZE=6
VITE_ITEMS_PAGE_SIZE=6
VITE_SALES_HISTORY_PAGE_SIZE=6
VITE_INVOICES_PAGE_SIZE=6
VITE_SALES_PAGE_SIZE=12
VITE_DASHBOARD_PAGE_SIZE=3
VITE_SUPPLIERS_PAGE_SIZE=10
VITE_WAREHOUSE_PAGE_SIZE=10
```

**Root `.env`** (Docker only): holds `DB_PASSWORD`, same value as in `backend/.env`. `dockerwithrun.bat` creates it from `backend/.env` when missing. The package is loaded from the API; no package-selection frontend variable is needed.

## Business card

Settings > Business card builds the card from the saved Settings. Nothing is duplicated or stored in the database.

- The QR code is the real customer menu link of the table you pick (`/menu/{token}`), taken from `GET /tables/{id}/qr`.
- The card is drawn as SVG and exported to PNG in the browser: no extra dependencies.
- The logo is fetched through `GET /settings/shop/logo` so the PNG export is not blocked by CORS.
- Card colors are saved in the browser (`localStorage`, key `businessCard:theme`), not on the server.
- Print uses a 3.5 × 2 in page with no margin. Download can include 0.125 in bleed (1125 × 675 px) or be trimmed (1050 × 600 px).

Main files: `frontend/src/pages/admin/businessCard/`, `frontend/src/components/businessCard/`, `frontend/src/utils/businessCard.js`.

## Project structure

```
smart-qr-system/
├── backend/             Laravel API
├── frontend/            React + Vite app
├── docker-compose.yml   PostgreSQL, backend, frontend
├── dockerwithrun.bat    Docker helper
├── USER_GUIDE.md        Guide for shop owners and staff
├── run.bat              Local dev launcher
└── initialize.bat       Seed database in Docker
```

## API

Base path: `/api/v1`

**Public**

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/login` | Log in |
| POST | `/auth/forgot-password` | Request password reset |
| POST | `/auth/reset-password` | Reset password |
| GET | `/public/menu/{token}` | Shop and table info |
| GET | `/public/menu/{token}/categories` | Menu categories |
| GET | `/public/menu/{token}/items` | Menu items |

**Admin** (Sanctum token required)

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/logout` | Log out |
| GET | `/auth/me` | Current user |
| GET | `/dashboard` | Dashboard data |
| GET, PUT | `/settings/shop` | Settings |
| GET | `/settings/shop/logo` | Logo file with CORS headers (used by the business card export) |
| GET, PUT | `/settings/menu-theme` | Menu design and colors |
| CRUD | `/categories` | Categories |
| POST | `/categories/reorder` | Reorder categories |
| CRUD | `/items` | Items |
| PATCH | `/items/{item}/availability` | Toggle availability |
| CRUD | `/tables` | Tables |
| PATCH | `/tables/{table}/status` | Change table status |
| GET | `/tables/{table}/qr` | QR code |
| GET | `/tables/{table}/qr/print` | Print data |
| GET | `/tables/{table}/qr/download` | Download QR |
| POST | `/tables/{table}/qr/regenerate` | New QR token |

**Double Gold** (Sanctum token and Double Gold shop package required)

| Method | Path | Purpose |
|---|---|---|
| GET, POST | `/sales` | List sales and create a sale |
| GET | `/sales/{sale}` | Sale details |
| POST | `/sales/{sale}/items` | Add a sale item |
| POST | `/sales/{sale}/payments` | Record a payment |
| POST | `/sales/{sale}/refunds` | Record an authorized refund |
| GET | `/invoices` | List invoices |
| GET | `/invoices/{invoice}` | Invoice details |
| POST | `/sales/{sale}/invoice` | Issue an invoice |
| GET | `/reports/dashboard` | Financial and invoice summary with daily trend |
| GET | `/reports/sales`, `/reports/daily`, `/reports/weekly`, `/reports/monthly` | Sales and time-period reports |
| GET | `/reports/products`, `/reports/categories` | Product and category sales performance |
| GET | `/reports/cash`, `/reports/invoices`, `/reports/refunds` | Cash, invoice-status, and refund reports |
| GET | `/reports/export?report={report}&format={xlsx\|pdf}` | Download a report |

Report endpoints accept date presets (`today`, `yesterday`, `last_7_days`, `last_30_days`, `this_month`, `previous_month`) or `period=custom` with `start_date` and `end_date`. The API applies shop scoping and package authorization.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Composer dependencies require a PHP version ">= 8.4.1"` | PHP too old. Backend image must be `php:8.4-cli-alpine` or newer. Run `docker compose build --no-cache backend`. |
| Backend container keeps restarting | Run `docker compose logs backend`. Check `backend/.env` has `APP_KEY`, `DB_PASSWORD`, `MAIN_ADMIN_PASSWORD`. |
| Business card shows a letter, not the logo | Upload a logo in Settings > Profile, save, then reload. The backend must be running so `/settings/shop/logo` works. |
| Business card colors reset | Colors live in browser storage. Another browser, device or cleared site data starts from the defaults. |
| Frontend change not showing | Docker frontend needs rebuild, or use `run.bat frontend`. |
| Login or CORS error | `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS` must match the frontend URL. |
| Need a clean database | `dockerwithrun.bat reset`, then `dockerwithrun.bat detach` and `initialize.bat`. |
