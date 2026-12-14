# Admin Quotes — Specification and Implementation Plan

Status: backend implemented (branch `admin_view_backend`). Admin UI is a follow-up.
Last updated: 2026-12-14

## 1. Goal

Administrators need a cross-user view of financing quotes so they can review all
quotes and narrow the list to a specific user by searching the owner's name or
email. Regular users must not gain access to other users' quotes: the existing
owner-scoped `/api/v1/quotes` endpoints remain unchanged.

The login and registration responses also expose the authenticated user's type
(`role`) at the top level so the frontend can branch behavior (for example,
show an admin view) without decoding the JWT.

## 2. API

Base path `/api/v1`, all endpoints require a Bearer access token. Users with a
forced password change receive `403` (same guard as every protected route).

### `GET /api/v1/quotes/admin`

Admin-only (`@Roles(Role.Admin)`).

Query parameters:

| Parameter | Type | Rules |
| --- | --- | --- |
| `search` | string, required | Trimmed, non-empty, max 254 characters; case-insensitive substring match against the quote owner's `fullName` or `email`. SQL `LIKE` wildcards (`%`, `_`) in the term are matched literally. Missing, empty/whitespace-only, non-string, repeated, or over-length `search` returns `400`. |

Response `200`:

```json
{
  "results": [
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
      "expiresAt": "2026-12-21T00:00:00.000Z",
      "owner": {
        "id": "3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b",
        "fullName": "Alice Smith",
        "email": "alice@example.com"
      }
    }
  ]
}
```

- `search` is mandatory: every request must filter by owner name or email.
- Results are newest-first, limited to the latest 50 quotes matching `search`.
- Each item is a normal quote response extended with `owner: { id, fullName,
  email }`. Password hashes and other user secrets are never returned.
- Quotes are joined to the `users` table on `owner_id`, so quotes owned by
  soft-deleted users remain visible with their owner's name and email.
- Errors: `400` missing/invalid query parameters, `401` missing/invalid token,
  `403` non-admin role or password change required.

Route ordering: the static `quotes/admin` route is registered before the
`quotes/:id` route so `admin` is never parsed as a quote UUID.

### Auth role

`POST /api/v1/auth/login` and `POST /api/v1/users` (registration) return the
same `LoginResponse` with the user's role exposed both at the top level and in
`user.role`:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "tokenType": "Bearer",
  "expiresIn": 3600,
  "role": "user",
  "user": {
    "id": "3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b",
    "fullName": "Alice Smith",
    "email": "alice@example.com",
    "role": "user",
    "mustChangePassword": false,
    "createdAt": "2026-12-14T00:00:00.000Z",
    "updatedAt": "2026-12-14T00:00:00.000Z"
  }
}
```

`role` is `"admin"` or `"user"`. Registration always returns `"user"`.

## 3. Backend structure

The endpoint lives in the quotes feature slice:

```text
backend/src/quotes/
├── domain/quote.ts                              # AdminQuote, QuoteOwner, list options
├── repository/
│   ├── quote.entity.ts                          # owner relation via owner_id
│   ├── quote.repository.ts                      # findAllWithOwner contract
│   └── typeorm-quote.repository.ts              # joined query + escaped ILIKE search
├── service/
│   ├── quotes.service.ts                        # listAll(search?) contract
│   └── quotes.service.impl.ts
├── controller/
│   └── admin-quotes.controller.ts               # GET /api/v1/quotes/admin
├── contracts/
│   ├── admin-quote-list.query.ts                # search validation + Swagger
│   └── admin-quote.response.ts                  # owner + admin list responses
└── quotes.module.ts                             # admin controller registered first
```

- `AdminQuotesController` is class-level `@Roles(Role.Admin)`; global guards
  enforce authentication, role, and forced password change.
- `QuotesService.listAll(search)` passes `{ search, limit: QUOTE_LIST_LIMIT }`
  to `QuoteRepository.findAllWithOwner`.
- The TypeORM repository joins `quotes.owner` (`users`) and always filters with
  `owner.fullName ILIKE :pattern OR owner.email ILIKE :pattern` after escaping
  `\`, `%`, and `_` in the trimmed search term.
- No database migration is required.
- `LoginResponse` (`backend/src/auth/contracts/login.response.ts`) adds the
  top-level `role` field; the frontend `LoginResponse` type in
  `frontend/src/types/api.ts` mirrors it.

## 4. Decisions and open questions

Decisions made so far:

- **Path:** `GET /api/v1/quotes/admin`, not `/api/v1/admin/quotes`.
- **Isolation:** user quote endpoints stay owner-scoped (admins still receive
  `404` for another user's quote by id); the admin list is the only cross-user
  read.
- **Response:** latest 50 quotes newest-first with `owner` info, matching the
  existing list envelope `{ results: [...] }`.
- **Filter:** required `search` query parameter matched case-insensitively
  against owner name or email, with literal wildcard matching.
- **Auth role:** login and registration return `role` at the top level and in
  `user.role`.

Open questions for later:

- Should the admin view include pagination or a higher/unbounded limit instead
  of the latest 50 matching quotes?
- Should `search` also match the quote id or address?
- Should soft-deleted owners' quotes be hidden from the admin list?
