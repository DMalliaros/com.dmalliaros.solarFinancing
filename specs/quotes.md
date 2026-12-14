# Quotes — Specification and Implementation Plan

Status: backend implemented (branch `add_quotes`). Frontend is a follow-up.
Last updated: 2026-12-14

## 1. Goal

An authenticated user can request a solar financing quote by supplying their
address, monthly electricity consumption, system size, and an optional down
payment. The backend calculates the system price, risk band, APR, and three
installment offers (5, 10, and 15 years), stores the complete calculation, and
returns the stored quote with its `id` so it can be retrieved later.

The legacy `notes` feature is fully removed (code, tests, schema, docs) before
the quotes feature is added.

## 2. Pricing model

All monetary values are in **EUR** (`currency: "EUR"`). The currency is fixed
for now and is stored with each quote so it can be exposed to clients and
changed per-quote in the future.

### 2.1 Inputs

| Field | Type | Rules |
| --- | --- | --- |
| `address` | string | Trimmed, required, 1–500 characters |
| `monthlyConsumptionKwh` | number | Finite, ≥ 0, at most 3 decimal places |
| `systemSizeKw` | number | Finite, > 0, at most 3 decimal places |
| `downPayment` | number, optional | Finite, ≥ 0, at most 2 decimal places; defaults to `0` |

Additional derived validation: `downPayment` must be strictly less than
`systemPrice` (financing a zero/negative principal is rejected with `400`).

### 2.2 Calculations

```text
systemPrice   = roundMoney(systemSizeKw * 1200)
principal     = roundMoney(systemPrice - downPayment)

risk band:
  A  if monthlyConsumptionKwh >= 400 AND systemSizeKw <= 6
  B  otherwise if monthlyConsumptionKwh >= 250
  C  otherwise

base APR (annual nominal rate, percent):
  A -> 6.9%
  B -> 8.9%
  C -> 11.9%
```

Note: band `B` depends only on consumption once band `A` fails — for example,
500 kWh with a 10 kW system is band `B`, not `A` or `C`.

Standard amortization for each term in **5, 10, 15 years** (`n = termYears * 12`,
`r = apr / 100 / 12`):

```text
monthlyPayment = principal * r / (1 - (1 + r)^(-n))    (rounded to 2 decimals)
```

If `principal === 0` the monthly payment is `0`. All money outputs are rounded
half-up to 2 decimal places, with intermediate calculations performed at full
floating-point precision. `apr` is returned/stored as a percent number (e.g.
`6.9` means 6.9% per year) and is identical for all three offers of a quote.

Each offer has the shape:

```json
{ "termYears": 5, "apr": 6.9, "principalUsed": 5000, "monthlyPayment": 98.77 }
```

`principalUsed` is the quote principal.

### 2.3 Worked example

Input: `monthlyConsumptionKwh = 500`, `systemSizeKw = 5`,
`downPayment = 1000`.

- `systemPrice = 5 * 1200 = 6000 EUR`
- `principal = 6000 - 1000 = 5000 EUR`
- Risk band: `500 >= 400` and `5 <= 6` → `A`, APR `6.9%`
- Offers:

| termYears | apr | principalUsed | monthlyPayment |
| --- | --- | --- | --- |
| 5 | 6.9 | 5000 | 98.77 |
| 10 | 6.9 | 5000 | 57.80 |
| 15 | 6.9 | 5000 | 44.66 |

## 3. Data model

Table `quotes` (PostgreSQL, owned by a committed TypeORM migration):

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | Generated server-side (v4) |
| `owner_id` | `uuid` NOT NULL | FK → `users(id)` `ON DELETE CASCADE`, indexed |
| `address` | `text` NOT NULL | Request address |
| `monthly_consumption_kwh` | `numeric(12,3)` NOT NULL | Input |
| `system_size_kw` | `numeric(12,3)` NOT NULL | Input |
| `down_payment` | `numeric(12,2)` NOT NULL | Input, defaulted to 0 |
| `currency` | `varchar(3)` NOT NULL DEFAULT `'EUR'` | Fixed currency |
| `system_price` | `numeric(14,2)` NOT NULL | Calculated |
| `principal` | `numeric(14,2)` NOT NULL | Calculated |
| `risk_band` | `varchar(1)` NOT NULL | Check constraint `IN ('A','B','C')` |
| `apr` | `numeric(5,2)` NOT NULL | Base APR percent |
| `offers` | `jsonb` NOT NULL | Snapshot of the three offers |
| `created_at` | `timestamptz` NOT NULL | Creation timestamp |
| `expires_at` | `timestamptz` NOT NULL | Expiration timestamp (`created_at` + configured expiration days) |

`offers` is stored as a JSONB snapshot because offers are immutable value
objects that belong to a quote; there is no independent offer lifecycle or
query requirement.

Quotes are strictly owner-scoped on the user endpoints: every read filters by
`owner_id` from the JWT, and admins do not get cross-user access there. A quote
belonging to another user is reported as `404` (not `403`) to avoid leaking its
existence. Cross-user access is available only through the dedicated admin
endpoint specified in [`admin-quotes.md`](admin-quotes.md).

In the domain and response contracts `createdAt` and `expiresAt` are `Date`
values. They are converted to ISO strings only at the persistence boundary;
Nest serializes the `Date` values to ISO 8601 strings in the HTTP JSON response.

Quote validity is configurable through `Configuration.quotes.expirationDays`
(default `7` days in both staging and production profiles, overridable with the
`QUOTE_EXPIRATION_DAYS` environment variable). `expiresAt` is computed once at
creation as `createdAt + expirationDays` and stored on the quote.

## 4. API

Base path `/api/v1`, all endpoints require a Bearer access token. Users with a
forced password change receive `403` (same guard as every protected route).

### `POST /api/v1/quotes`

Request:

```json
{
  "address": "12 Solar Street, Athens",
  "monthlyConsumptionKwh": 500,
  "systemSizeKw": 5,
  "downPayment": 1000
}
```

Response `201`:

```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "currency": "EUR",
  "address": "12 Solar Street, Athens",
  "monthlyConsumptionKwh": 500,
  "systemSizeKw": 5,
  "downPayment": 1000,
  "systemPrice": 6000,
  "principal": 5000,
  "riskBand": "A",
  "apr": 6.9,
  "offers": [
    { "termYears": 5, "apr": 6.9, "principalUsed": 5000, "monthlyPayment": 98.77 },
    { "termYears": 10, "apr": 6.9, "principalUsed": 5000, "monthlyPayment": 57.8 },
    { "termYears": 15, "apr": 6.9, "principalUsed": 5000, "monthlyPayment": 44.66 }
  ],
  "createdAt": "2026-12-14T00:00:00.000Z",
  "expiresAt": "2026-12-21T00:00:00.000Z"
}
```

Errors: `400` validation failure (including `downPayment >= systemPrice`),
`401` missing/invalid token, `403` password change required.

### `GET /api/v1/quotes/:id`

Returns the stored quote (`200`) if it exists and belongs to the caller.
`404` when missing or owned by someone else; `400` when `:id` is not a UUID.

### `GET /api/v1/quotes`

Returns the caller's latest 50 quotes newest-first (`200`), ordered by the
database query (`ORDER BY created_at DESC LIMIT 50`). The body is an object so
pagination metadata can be added later without a breaking change:

```json
{
  "results": [
    /* QuoteResponse objects, newest first */
  ]
}
```

Included to support a future quote history UI.

## 5. Backend structure

```text
backend/src/quotes/
├── domain/
│   ├── pricing.ts            # pure pricing/amortization functions
│   ├── quote.ts              # Quote, QuoteOffer, createQuote factory
│   └── quote-errors.ts       # InvalidDownPaymentError
├── repository/
│   ├── quote.entity.ts       # TypeORM entity
│   ├── quote.repository.ts   # abstract contract
│   └── typeorm-quote.repository.ts
├── service/
│   ├── quotes.service.ts     # abstract contract
│   └── quotes.service.impl.ts
├── controller/
│   └── quotes.controller.ts
├── contracts/
│   ├── create-quote.request.ts
│   └── quote.response.ts
└── quotes.module.ts
```

Wiring: `QuotesModule` is registered in `AppModule`; `QuoteEntity` is registered
in `createDataSourceOptions()`. The module follows the existing
`controller → service → repository` contract-injection pattern. The admin quote
listing controller and contracts live in the same module and are documented in
[`admin-quotes.md`](admin-quotes.md).

### Migrations

1. `AddUsers1797244201560` — creates the `users` table and active-user unique
   indexes.
2. `CreateQuotes1797266452386` — creates `quotes` (including `expires_at`), its
   risk-band check constraint, owner FK (`ON DELETE CASCADE`), and
   `IX_quotes_owner_id`.

## 6. Decisions and open questions

Decisions made so far (revisit if product requirements change):

- **Currency:** fixed EUR, stored per quote and returned in the response.
- **Rounding:** money rounded to 2 decimals; inputs stored as `numeric`.
- **Down payment:** optional, defaults to `0`; must be `>= 0` and `< systemPrice`.
- **Risk band B:** evaluated whenever band A does not apply and consumption is
  `>= 250`, regardless of `systemSizeKw`.
- **Offers storage:** JSONB snapshot on `quotes`.
- **Ownership:** owner-only reads on user endpoints; another user's quote
  returns `404`. Admin cross-user reads are specified separately in
  [`admin-quotes.md`](admin-quotes.md).
- **Retrieval:** `GET /api/v1/quotes/:id` plus `GET /api/v1/quotes` list.
- **Notes cleanup:** the notes feature, tests, routes, docs, and template
  `notes` database credentials are removed from the backend.

Open questions for later:

- Should users be able to lock an offer, or is a quote purely informational?
- Should `downPayment === systemPrice` be allowed as a 0-payment quote?
- Will currency become a request field or per-market configuration?
- Frontend flow: quote request form, offer comparison, quote history/retrieval.
