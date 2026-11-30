# Smart QR Menu System

A QR-code menu for shops. Every table gets its own QR code. Customers scan it and browse the shop menu on their phone. Admins manage the menu, tables and the look of the customer page.

## Contents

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
- Tables: create, edit, change status.
- QR codes: view, print, download, regenerate per table.
- Customize: choose design (Modern Grid, List View, Modern Showcase), colors, font and card style. Live preview in Mobile, Tablet and Desktop device frames.
- Shop settings, secure login, password reset.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Laravel 13, PHP 8.4+, Sanctum, simple-qrcode |
| Frontend | React 19, Vite 8, React Router 7, Bootstrap 5, lucide-react |
| Database | MySQL 8.4 |
| Deployment | Docker Compose (MySQL, backend, nginx frontend) |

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

Log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`.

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

Needs PHP 8.4.1+, Composer, Node.js 22+ and a running MySQL 8 with database `smart_qr_menu`.

```bat
run.bat              :: backend and frontend in two windows
run.bat backend      :: backend only, http://localhost:8000
run.bat frontend     :: frontend only, http://localhost:5173
```

`run.bat backend` checks the PHP version, installs Composer packages, generates `APP_KEY`, links storage, runs migrations and serves the API. `run.bat frontend` installs npm packages and starts Vite with hot reload.

Seed data without Docker:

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

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=smart_qr_menu
DB_USERNAME=root
DB_PASSWORD=your_db_password

FRONTEND_URL=http://localhost:5173
SANCTUM_STATEFUL_DOMAINS=localhost:5173
SANCTUM_TOKEN_EXPIRATION=1440
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose_a_strong_password
```

`ADMIN_PASSWORD` is required. If blank, the seeder does not create the admin. An existing admin is never changed.

**`frontend/.env`**

```env
VITE_API_URL=http://localhost:8000/api/v1

# Optional: rows per page
VITE_TABLES_PAGE_SIZE=6
VITE_CATEGORIES_PAGE_SIZE=6
VITE_ITEMS_PAGE_SIZE=6
VITE_DASHBOARD_PAGE_SIZE=3
```

**Root `.env`** (Docker only): holds `DB_PASSWORD`, same value as in `backend/.env`. `dockerwithrun.bat` creates it from `backend/.env` when missing.

## Project structure

```
smart-qr-system/
├── backend/             Laravel API
├── frontend/            React + Vite app
├── docker-compose.yml   MySQL, backend, frontend
├── dockerwithrun.bat    Docker helper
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
| GET, PUT | `/settings/shop` | Shop settings |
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

## Troubleshooting

| Problem | Fix |
|---|---|
| `Composer dependencies require a PHP version ">= 8.4.1"` | PHP too old. Backend image must be `php:8.4-cli-alpine` or newer. Run `docker compose build --no-cache backend`. |
| Backend container keeps restarting | Run `docker compose logs backend`. Check `backend/.env` has `APP_KEY`, `DB_PASSWORD`, `ADMIN_PASSWORD`. |
| Frontend change not showing | Docker frontend needs rebuild, or use `run.bat frontend`. |
| Login or CORS error | `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS` must match the frontend URL. |
| Need a clean database | `dockerwithrun.bat reset`, then `dockerwithrun.bat detach` and `initialize.bat`. |
