# AutoVista Motors

A luxury dark-themed digital car showroom built with **React**, **Vite**, **Express**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, **react-hook-form + zod**, and **Lucide icons**.

## Key Features

- **Home (`/`)**: Full-bleed hero with make/model/max-price search, featured cars carousel (6 vehicles), Browse by Brand & Body Type, Why Choose Us guarantees, live EMI calculator, testimonials slider, FAQ accordion, and final CTA banner.
- **Inventory (`/cars`)**: URL-synced filter sidebar (brand, body type, fuel, transmission, year range, price slider, status), sorting, grid/list layout toggle, pagination, and skeleton loaders.
- **Car Details (`/cars/:id`)**: Image gallery with thumbnails and keyboard-accessible fullscreen lightbox, full specification table, included features list, pre-filled EMI estimator, **Book Test Drive** and **WhatsApp Us** CTAs, and similar vehicles.
- **Book Test Drive (`/test-drive`)**: 3-step validated wizard (`react-hook-form` + `zod`) posting to `POST /api/test-drive` with a booking confirmation summary.
- **Finance (`/finance`)**: Interactive EMI calculator (12–84 months), checkable documents checklist, and financing FAQs.
- **About & Contact (`/contact`)**: Showroom details, opening hours, embedded interactive map, and validated contact form posting to `POST /api/lead`.
- **AutoVista Assistant**: Floating bottom-right chat widget with streaming responses, suggested prompts, configurable webhook endpoint (`VITE_CHAT_ENDPOINT`), and an intelligent catalog-aware fallback assistant.

## Environment Variables

Copy `.env.example` to `.env` and configure any optional integrations:

| Variable | Scope | Description |
| --- | --- | --- |
| `N8N_WEBHOOK_URL` | Server | Optional webhook endpoint to receive JSON payloads from `POST /api/test-drive` and `POST /api/lead`. |
| `VITE_CHAT_ENDPOINT` | Client | Optional webhook/agent URL for **AutoVista Assistant** (equivalent to `NEXT_PUBLIC_CHAT_ENDPOINT`). Falls back to the built-in catalog assistant when empty. |
| `VITE_WHATSAPP_NUMBER` | Client | Digits-only international number used for **WhatsApp Us** links (default: `13105550194`). |
| `DATA_SOURCE` | Server | Inventory adapter selector (`seed` \| `mongodb` \| `google-sheets`). |

## Local Development

```bash
npm install
npm run dev
```

The Express API and Vite dev middleware run together on `http://localhost:3000`.

### API Routes

- `GET /api/cars` — Query params: `q`, `make`, `model`, `bodyType`, `fuel`, `transmission`, `status`, `minYear`, `maxYear`, `minPrice`, `maxPrice`, `featured`, `sort`, `page`, `limit`.
- `GET /api/cars/:id` — Returns vehicle details by ID or slug plus up to 3 similar vehicles.
- `POST /api/test-drive` — Validates booking payload with `zod` and forwards to `N8N_WEBHOOK_URL` if configured.
- `POST /api/lead` — Validates contact/finance inquiry payload with `zod` and forwards to `N8N_WEBHOOK_URL` if configured.

## Swapping the Data Source

Vehicle data access is abstracted behind `CarDataSource` in `src/lib/data-source.ts`. Implement the interface for MongoDB or Google Sheets and return it from `createCarDataSource()` based on `DATA_SOURCE`.

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```
