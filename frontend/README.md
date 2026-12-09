# Smart QR System: Frontend

React 19 + Vite 8 admin and customer app. See the [root README](../README.md) for the full system and the [user guide](../USER_GUIDE.md) for usage.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build
npm run lint       # Oxlint
npm test           # focused Double Gold POS and reports validation tests
```

Or use `run.bat frontend` from the repo root.

## Environment

`frontend/.env`

```env
VITE_API_URL=http://localhost:8000/api/v1
# Optional rows per page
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

The current package is loaded from the API. Configure the expected product key
only in `backend/.env`; the frontend submits an entered key for server-side
validation but never embeds the configured key.

## Structure

```
src/
├── api/          Axios services, one file per resource
├── components/   common, forms, menu (customer view), businessCard
├── context/      Auth, Theme, Toast
├── hooks/        useBranding, usePublicMenu, useDebounce, ...
├── layouts/      AdminLayout, AuthLayout
├── pages/
│   ├── admin/    dashboard, categories, menu (items), tables (QR codes),
│   │             settings (tabs: Profile, Business card, Customize),
│   │             businessCard, customize, doubleGold (POS, sales, invoices, reports)
│   ├── auth/     login, forgot and reset password
│   └── public/   customer menu (/menu/:token)
├── routes/       ProtectedRoute
├── styles/       theme.css (design tokens, light and dark)
└── utils/        format, menuTheme, qr, businessCard
```

Convention: Page → Component → Service (`src/api`) → Backend API.

## Routes

| Path | Page |
|---|---|
| `/menu/:token` | Customer menu |
| `/admin/login` | Login |
| `/admin` | Dashboard |
| `/admin/categories` | Categories |
| `/admin/items` | Items |
| `/admin/tables` | QR Codes |
| `/admin/settings` | Settings (Profile, Business card, Customize) |
| `/admin/customize` | Redirects to `/admin/settings` |
| `/admin/sales` | Double Gold cash sales (POS) |
| `/admin/sales_history` | Double Gold sales history and details |
| `/admin/invoices` | Double Gold invoice history, details and printing |
| `/admin/reports` | Double Gold date-filtered reporting and exports |

Double Gold routes and sidebar links are shown only when the authenticated shop's
server-provided package is `double_gold`. The backend remains authoritative for
feature access.

## Notes

- Business card: SVG rendered in `components/businessCard`, exported to PNG by `utils/businessCard.js`. Colors persist in `localStorage` (`businessCard:theme`).
- Theme tokens live in `src/styles/theme.css`. Use them, not hard-coded colors, so dark mode works.
