# Smart Stock

An Arabic, right-to-left point-of-sale and inventory system for a retail shop, with an AI assistant that helps the owner read the shop's own numbers.

The interface is Arabic and RTL; this README is in English.

The app covers the full day-to-day of a small shop: selling at the counter, printing invoices, handling refunds, tracking every stock movement, and reading sales and profit reports. An AI assistant answers questions about the shop's data and prepares changes as a draft card that only the admin can confirm.

## Features

**Selling**
- Barcode-first POS screen with a cart, quantity control and a printable receipt.
- Cash or card, with amount received and change calculated.
- Invoice discounts, admin only.
- Sequential invoice numbering, safe against two cashiers selling at the same moment.
- Each sale carries a `requestId`, so a double click or a retried request never creates a duplicate invoice.
- Prices are re-checked at checkout, so a price edited mid-sale cannot slip through.
- Stock is decremented as part of the sale and rolled back if any line fails.

**Invoices and refunds**
- Invoice log and lookup by invoice number.
- Full or partial refunds per line, with a required reason.
- Refunds are idempotent and concurrency-safe: two refunds on the same invoice at once cannot over-refund it.
- VAT is split out per refund, stock goes back to inventory, and the movement ledger records it.
- Every invoice keeps a snapshot of each product's name, price and cost, so later edits never rewrite history.

**Products and categories**
- Name, specs (size, colour), category, unique barcode, unit (piece / box / kg / metre), cost, price, quantity and a low-stock threshold.
- Product images from an upload or from a URL the server fetches itself, with SSRF protection (private address ranges blocked, 8 MB limit, image types only).
- Images are stored with the product and excluded from list queries to keep pages fast.

**Inventory**
- A movement ledger for every change: opening balance, stock added, correction, sale, refund — with quantity before and after, who did it and why.
- Add stock and stock-count correction screens.
- Low-stock visibility on the dashboard and in reports.

**Reports**
- Period report: sales, VAT, cost, profit, discounts, refunds, cash vs card, invoice count and average invoice.
- Day-by-day series, switching to monthly for longer ranges (up to two years per report).
- Top 10 products by quantity and by revenue.

**Users and access**
- Admin and cashier roles.
- bcrypt password hashing and 7-day JWT sessions.
- Login lockout after 5 failed attempts within 15 minutes.
- A password version on each account, so changing a password signs out every old session.
- Admins can create users, reset passwords and deactivate accounts.
- Cost price is never sent to a cashier's device.

**AI assistant (admin only)**
- Answers in Arabic from live shop data, never from guesses: period reports, product lookup, low-stock and out-of-stock items, sales velocity, stock-out forecasting with a suggested supplier order, idle stock, and "what if I change this price" simulations.
- Changes are proposed as a draft card: adding categories or products, editing, deleting, or adjusting quantities. Nothing is written until the admin reviews the card and confirms it.
- The assistant cannot sell, refund or manage users, and it treats product and category names as data, not instructions.

**Live updates**
- Socket.IO pushes a signal when products or sales change, so a second device refreshes on its own. Only the fact that something changed is broadcast; each device then fetches what its own role is allowed to see.

## Tech stack

| Layer | Stack |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, React Router 7, Socket.IO client, `motion`, `lucide-react`, IBM Plex Sans Arabic, oxlint |
| Backend | Node.js, Express 5, TypeScript (run with `tsx`), Mongoose 9 / MongoDB, Socket.IO, JWT (`jsonwebtoken`), bcrypt |
| AI | Gemini through its OpenAI-compatible chat-completions endpoint, with function calling |

## Project structure

```
smart-stock/
├── backend/
│   ├── nodemon.json          # dev runner: nodemon + tsx
│   └── src/
│       ├── index.ts          # server, env checks, Mongo connection, route mounting
│       ├── models/           # user, category, product, sale, movement, counter
│       ├── routes/           # one router per area
│       ├── services/         # business logic (sales, stock, reports, assistant, …)
│       ├── middlewares/      # JWT guard, admin guard
│       └── types/
└── frontend/
    └── src/
        ├── pages/            # Login, Home, POS, Sales, Products, Stock, Reports, Users, Categories
        ├── components/       # layout, forms, receipt, assistant card, dialogs
        ├── context/          # auth, live updates, toasts
        ├── services/         # api client, formatting, dates
        └── constants/        # backend URL
```

## Getting started

**Requirements**

- Node.js 20.19+ or 22.12+ (required by Vite 8) and npm.
- A MongoDB database, local or Atlas.
- Optional: a Gemini API key, only if you want the AI assistant.

**1. Clone**

```bash
git clone https://github.com/faisalnuhim/smart-stock.git
cd smart-stock
```

**2. Backend**

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
MONGO_URI=mongodb://127.0.0.1:27017/smart-stock
JWT_SECRET=replace-with-a-long-random-string
ADMIN_EMAIL=owner@example.com
ADMIN_PASSWORD=replace-with-a-password-of-8-chars-or-more
AI_API_KEY=
AI_BASE_URL=
AI_MODEL=
```

Then start it:

```bash
npm run dev
```

The API listens on **http://localhost:5000** (the port is set in `backend/src/index.ts`).

On startup the server refuses to run without `MONGO_URI` and `JWT_SECRET`. If no admin account exists yet, it creates one from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; if those are missing, it logs a message and starts without an admin. Log in once, then change that password from the account screen.

**3. Frontend**

```bash
cd frontend
npm install
npm run dev
```

Vite serves the app on **http://localhost:5173**. It calls the backend URL in `frontend/src/constants/baseUrl.ts` (`http://localhost:5000` by default), so change that file when you deploy.

**Production build**

```bash
cd frontend
npm run build     # type-check + bundle into dist/
npm run lint
```

The backend is written in TypeScript and runs straight from source through `tsx`; there is no separate build step or start script.

## Environment variables

All of these live in `backend/.env`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Secret used to sign session tokens. Use a long random value. |
| `ADMIN_EMAIL` | No | Email for the first admin account, created once if no admin exists. |
| `ADMIN_PASSWORD` | No | Password for that first admin, at least 8 characters. |
| `AI_API_KEY` | No | Gemini API key. Without it the assistant replies that it is not enabled; the rest of the app works normally. |
| `AI_BASE_URL` | No | Overrides the default `https://generativelanguage.googleapis.com/v1beta/openai`. Any OpenAI-compatible endpoint works. |
| `AI_MODEL` | No | Forces a single model. By default it tries `gemini-3.5-flash-lite` and falls back to `gemini-3.1-flash-lite`. |

Never commit `.env`. It is already ignored by `backend/.gitignore`.

## API overview

All routes are JSON. Everything except login and product images needs `Authorization: Bearer <token>`.

| Route | Access | What it does |
| --- | --- | --- |
| `POST /user/login` | public | Log in, returns a token and the user. |
| `GET /user/me` | any user | Current user. |
| `PUT /user/me/password` | any user | Change own password. |
| `GET/POST /user`, `PUT /user/:id`, `PUT /user/:id/password`, `PUT /user/:id/active` | admin | Manage accounts. |
| `GET /category` | any user | List categories. |
| `POST/PUT/DELETE /category` | admin | Manage categories. |
| `GET /product` | any user | List products (cost price hidden from cashiers). |
| `GET /product/:id/image` | public | Product image. |
| `POST/PUT/DELETE /product`, `POST /product/image-link` | admin | Manage products; fetch an image from a URL. |
| `GET /sale` | any user | Invoice log. |
| `GET /sale/number/:number` | any user | Find an invoice by its number. |
| `POST /sale` | any user | Create a sale. |
| `POST /sale/:id/refund` | any user | Refund lines from an invoice. |
| `GET /stock` | admin | Movement ledger. |
| `POST /stock/:id/add`, `POST /stock/:id/correct` | admin | Add stock, correct a count. |
| `GET /report?from=YYYY-MM-DD&to=YYYY-MM-DD` | admin | Period report. |
| `POST /assistant` | admin | Ask the AI assistant. |

## Notes and limitations

- VAT is fixed at **15%**, and prices are stored VAT-inclusive. Each invoice keeps the rate it was sold with, so changing the constant later does not alter old reports.
- One shop, one warehouse: there is no multi-branch or supplier module.
- There is no automated test suite and no CI yet.
- The project is not deployed; it runs locally against your own MongoDB.
