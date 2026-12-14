# Scaffolding Project

A personal starter template for a **React (Vite)** frontend and a **NestJS** backend, both TypeScript, managed with **Yarn 4**, with **PostgreSQL** persistence running in Docker.

The template ships working vertical slices — authentication/users and owner-scoped financing quotes — so the full path from React through the Vite proxy, Nest controller, guards, service, repository contract, and PostgreSQL is proven rather than theoretical.

## What is included

- React 19 + Vite 8 + TypeScript 7 frontend with Bootstrap 5, including a small login flow, session-stored bearer token, and forced password-change screen. The quotes backend is implemented; the quotes UI is a follow-up (see [`specs/quotes.md`](specs/quotes.md)).
- NestJS 12 backend with TypeScript 6, global `/api` prefix, validation, and CORS support.
- PostgreSQL persistence via TypeORM entities, repository contracts, and migrations (`pg` driver).
- Authentication and authorization: local email/password login with bcrypt, JWT bearer tokens (`@nestjs/jwt` signing, `@nestjs/passport` + `passport-jwt` verification), global JWT/role/forced-password-change guards, and admin-only user administration and soft-deleted users.
- Two configuration profiles (`staging` and `production`) selected by `NODE_ENV`, injected as typed configuration.
- A bootstrap admin CLI (`yarn admin:create`).
- A pragmatic ports-and-adapters structure for the `auth`, `users`, and `quotes` features.
- Correlation IDs (`X-Correlation-ID`) honored from the frontend, echoed on every response, and carried by structured logs.
- Swagger UI and OpenAPI JSON for the API, including bearer authentication.
- oxlint + Prettier in both apps, Vitest on the backend, and a root Yarn command surface.

## Not included

- Admin user-management screens (create, remove, reset password).
- A concrete external identity provider integration. A provider seam is in place for OIDC/SAML later.
- Organizations or multi-tenancy.
- Email delivery/verification and email-based password reset.
- Refresh tokens, token revocation lists, MFA, account lockout, and login rate limiting.
- CI pipelines.
- Shared DTO package (types are copied deliberately).
- Yarn workspaces (the apps keep independent lockfiles).
- React Router or a state-management library.
- Frontend tests.

## Prerequisites

- Node.js 22.22+ (see `.nvmrc`).
- Docker Desktop (or another Docker daemon), running for Postgres and e2e tests.
- Corepack, enabled once:

```bash
corepack enable
```

## Quick start

```bash
yarn install
cp backend/.env.example backend/.env   # if it does not exist; replace the dev JWT_SECRET for real deployments
yarn db:up
yarn db:migrate
ADMIN_FULL_NAME='Admin User' \
ADMIN_EMAIL=admin@example.com \
yarn admin:create
yarn dev
```

`yarn install` installs the root tooling and runs `postinstall`, which installs both apps. `yarn db:up` starts Postgres in Docker and waits until it is healthy; `yarn db:migrate` applies the TypeORM migrations. `yarn admin:create` creates the first active admin from the `ADMIN_*` environment variables, using the normal backend environment (`DATABASE_URL`, `JWT_SECRET`) from `backend/.env`. The bootstrap admin is created with `mustChangePassword: true`, so its first login can only reach `GET /api/v1/users/me` and `PUT /api/v1/users/me/password`; change the password and log in again before using the rest of the API.

- Frontend: http://localhost:4001 (log in with the bootstrap admin; you are prompted to change its password first)
- Backend: http://localhost:4000
- Swagger: http://localhost:4000/api/docs
- Health: http://localhost:4000/api/v1/health

## Commands

Run these from the repository root.

| Command | Behaviour |
| --- | --- |
| `yarn install` | Installs root tooling and both apps (via `postinstall`) |
| `yarn install:all` | Reinstalls both apps without touching the root |
| `yarn dev` / `yarn start` | Starts backend then frontend; Ctrl-C stops both |
| `yarn build` | Builds backend and frontend |
| `yarn lint` | Lints backend and frontend |
| `yarn test` | Runs backend unit tests (no Docker) |
| `yarn test:e2e` | Runs backend e2e tests (requires Docker) |
| `yarn admin:create` | Creates the first active admin from `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`; idempotent when an active admin already exists |
| `yarn db:up` | Starts Postgres in Docker and waits for health |
| `yarn db:down` | Stops Postgres; keeps the data volume |
| `yarn db:migrate` | Applies pending TypeORM migrations (`typeorm migration:run`) |
| `yarn db:migrate:dev <path>` | Generates a migration from the entity diff (`typeorm migration:generate`) |
| `yarn db:migrate:revert` | Reverts the last applied TypeORM migration |
| `yarn db:reset` | Destroys the data volume, recreates Postgres, and applies migrations |
| `yarn init:project <name>` | Renames the template for a new project |

Per-app commands work too, for example `yarn --cwd backend start:dev` and `yarn --cwd frontend dev`.

## Repository layout

```text
.
├── frontend/                     # Vite + React app (own package.json + yarn.lock)
├── backend/                      # NestJS app (own package.json + yarn.lock)
│   ├── scripts/                  # CLI entrypoints: create-admin.ts, typeorm-data-source.ts (run via tsx, outside src/)
│   ├── src/config/               # typed configuration, env parsing, staging/production profiles
│   ├── src/auth/                 # login, JWT strategy/guards, provider seam, decorators
│   ├── src/users/                # users domain/repository/service/controller
│   ├── src/database/             # global TypeORM DataSource factory, migrations, registry
│   ├── src/quotes/               # owner-scoped financing quote feature slice (pricing, persistence, API)
│   ├── src/health/               # public health endpoint + response contract
│   ├── src/shared/correlation/   # correlation contract, context, middleware, correlatedFetch
│   ├── src/shared/logging/       # pino config, app logger, logging module
│   ├── src/shared/password/      # password hasher contract + bcrypt adapter
│   └── test/                     # unit/ (Docker-free) and e2e/ (Testcontainers)
├── compose.yaml                  # Postgres for local development
├── scripts/                      # install, dev, init
├── specs/                        # specifications and implementation plans
├── .vscode/launch.json           # Nest debug configurations
└── package.json                  # root convenience scripts only
```

## Backend architecture

Each feature is a self-contained slice:

```text
users/
├── domain/          # pure interfaces and factories
├── repository/      # repository contract + Postgres adapter
├── service/         # service contract + implementation
├── controller/      # HTTP boundary
├── contracts/       # request/response classes (validation + Swagger)
└── users.module.ts  # wiring
```

Rules:

- `controller → service → repository`; the service depends only on repository contracts and domain types, never on `contracts/`, controllers, or concrete adapters.
- Contracts are abstract classes used as Nest DI tokens; implementations are `@Injectable()` and aliased with `useExisting`.
- Validation and Swagger decorators live only on the request/response classes.
- `DatabaseModule` is `@Global()` and wires the TypeORM `DataSource`; schema is owned by TypeORM migrations.
- Configuration is injected through the `CONFIGURATION` symbol provided by the global `ConfigurationModule`; features do not read `process.env` or call `ConfigService.get()` directly.

### Configuration profiles

Configuration is loaded once from one of two profile files in `backend/src/config/profiles/`:

- `NODE_ENV=production` loads the **production** profile.
- Any other value (including unset, `staging`, `development`, and `test`) loads the **staging** profile.

| Setting | Staging profile | Production profile |
| --- | --- | --- |
| bcrypt rounds | 10 | 12 |
| JWT issuer | `scaffolding-api-staging` | `scaffolding-api` |
| JWT audience | `scaffolding-web-staging` | `scaffolding-web` |
| JWT access TTL | 3600 seconds | 900 seconds |
| Auth provider | `local` | `local` |
| Swagger default | `true` | `false` |
| Log level default | `info` (`silent` when `NODE_ENV=test`) | `info` |
| Quote expiration | 7 days | 7 days |

Bcrypt rounds, JWT issuer/audience/TTL, auth provider, and the Swagger default are profile settings, not environment variables. Quote expiration defaults to 7 days in both profiles and can be overridden with `QUOTE_EXPIRATION_DAYS`. Secrets (`JWT_SECRET`, `DATABASE_URL` credentials) are supplied through the environment.

### Authentication and authorization

- **Users and roles:** each user has a full name, a unique active email (the unique login identifier and case-insensitive), a bcrypt password hash, and one role: `admin` or `user`. Full names are display names and do not need to be unique.
- **Registration:** `POST /api/v1/users` is public and accepts `{ fullName, email, password }`. It always creates the account with `role: "user"` and `mustChangePassword: false`, ignores any client-supplied `role`, and returns the same `LoginResponse` as login (`201`, `Cache-Control: no-store`). Admin accounts are not created through the API: bootstrap the first admin with `yarn admin:create`, and promote an existing user to `admin` manually in the database.
- **Passwords:** bcrypt is a one-way hash; plaintext passwords cannot be retrieved or decrypted. Passwords must be at least 12 characters and at most 72 UTF-8 bytes. No API response returns a password or password hash.
- **Login:** `POST /api/v1/auth/login` with `{ email, password }` returns a JWT access token (`tokenType: "Bearer"`, `expiresIn`, `user`). Tokens are signed with HS256 and the profile's secret, issuer, audience, and TTL; claims are `sub`, `email`, `fullName`, `role`, and `pwdChangeRequired`.
- **Protected routes:** every route is protected by default. Only `GET /api/v1/health` and `POST /api/v1/auth/login` are `@Public()`. Send `Authorization: Bearer <token>`.
- **Guards (in order):** `JwtAuthGuard` (`@nestjs/passport` + `passport-jwt` `JwtStrategy`), `RolesGuard` (`@Roles(...)`), and `MustChangePasswordGuard`. Users with `mustChangePassword: true` may only call `GET /api/v1/users/me` and `PUT /api/v1/users/me/password` until they change it and re-login.
- **Roles:** user administration (`DELETE /api/v1/users/:id`, `POST /api/v1/users/:id/password-reset`) is admin-only. Role changes are manual database operations.
- **Password reset:** an admin reset generates a one-time temporary password, returns it once, stores only its hash, and sets `mustChangePassword: true`. Users change their own password with their current password. There is no "retrieve/decrypt password" endpoint.
- **Soft delete:** removing a user sets `deleted_at`. They can no longer log in and their email becomes reusable by active users. Access tokens are stateless, so an already-issued token remains valid until it expires (at most the profile TTL).
- **Identity-provider seam:** `AuthProvider` currently has the `LocalAuthProvider` implementation. An OIDC/SAML provider can be added later behind the same contract without changing guards or roles. The local provider uses a cached dummy bcrypt hash on unknown emails to reduce timing leakage.

### Correlation IDs and logging

Every request carries exactly one correlation ID:

- Header: `X-Correlation-ID`, an RFC 4122 UUID. A valid client-supplied value is honored (normalized to lowercase); a missing or malformed value is replaced with a generated v4 UUID. Invalid values are never rejected and never logged.
- The effective ID is echoed on every response, including 4xx/5xx and pre-routing failures (including `401` and `403`), and exposed to cross-origin callers when CORS is enabled.
- `configureApp` installs the middleware before the body parser and router; the rest of the request runs inside an `AsyncLocalStorage` context (`shared/correlation/correlation.context.ts`).
- `nestjs-pino` writes JSON in production and pretty logs in development. Request lines carry `correlationId`, `method`, `path`, `status`, and `durationMs`; 5xx logs at `error`, 4xx at `warn`, and health/docs requests at `debug`. `authorization`, `cookie`, `set-cookie`, and password fields in request/response bodies are redacted.
- Services log through `AppLogger` (`shared/logging/app-logger.ts`), which merges the current correlation ID into every line.
- Outbound calls use `correlatedFetch()` (`shared/correlation/correlated-fetch.ts`). It forces the header from context, overriding any caller value, and mints a root ID outside a request.
- Context does not cross worker threads, queue consumers, or EventEmitter callbacks registered outside the request.

### Copying a module

1. Copy `backend/src/users/` to `backend/src/<feature>/`.
2. Rename files, interfaces, classes, controller route, contracts, and the table name.
3. Add a TypeORM entity, register it in `backend/src/database/data-source.ts`, add `TypeOrmModule.forFeature([<Entity>])` to the feature module, and update the provider aliases.
4. Generate a migration with `yarn db:migrate:dev src/database/migrations/<Feature>` and add the generated class to `backend/src/database/migrations/index.ts`.
5. Register the new module in `AppModule`.
6. Routes are protected by default: use `@CurrentUser()` for the caller's `AuthPrincipal`, `@Roles(Role.Admin)` for admin-only routes, and `@Public()` only for intentionally public routes. Inject `CONFIGURATION` rather than reading environment variables.
7. Copy the API types into `frontend/src/types/api.ts` and add calls to `frontend/src/api.ts` (requests automatically include the bearer token after login).
8. Build the UI slice.
9. Run backend `lint`, `test`, `test:e2e`, `build` and frontend `lint`, `build`.

## Environment variables

### Backend (`backend/.env`)

Start from `backend/.env.example`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | unset → staging | Selects the configuration profile (`production` or staging); also drives logging format and test silence |
| `JWT_SECRET` | none — startup fails | HS256 signing secret, at least 32 characters; required by both profiles; use a distinct value per deployment |
| `PORT` | `4000` | HTTP port |
| `LOG_LEVEL` | profile default (`info`; `silent` in tests) | pino log level |
| `CORS_ORIGIN` | unset | Comma-separated allowed origins; CORS is off when unset |
| `DATABASE_URL` | `postgres://solar_financing:solar_financing@localhost:5432/solar_financing` | Postgres connection string; matches Compose. Append `?sslmode=require` when the database requires TLS. |
| `SWAGGER_ENABLED` | profile default (`true` staging, `false` production) | Serve `/api/docs` |
| `QUOTE_EXPIRATION_DAYS` | `7` | Number of days a quote remains valid after creation |
| `ADMIN_FULL_NAME` | none | Bootstrap CLI only (`yarn admin:create`) |
| `ADMIN_EMAIL` | none | Bootstrap CLI only |
| `ADMIN_PASSWORD` | none | Bootstrap CLI only; never committed or persisted in `.env` |

The bootstrap CLI (`backend/scripts/create-admin.ts`) applies the same full-name/email/password validation as the API and reads the standard backend environment (`DATABASE_URL`, `JWT_SECRET`) in addition to the `ADMIN_*` variables. Suggested invocation:

```bash
ADMIN_FULL_NAME='Admin User' \
ADMIN_EMAIL=admin@example.com \
ADMIN_PASSWORD='<at-least-12-characters>' \
yarn admin:create
```

If an active admin already exists the command is a no-op and exits `0`. If an active non-admin owns the requested email it exits non-zero without promoting or overwriting the account.

### Frontend (`frontend/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | API base URL; the dev proxy handles it locally |

Both apps commit `.env.example`; `.env` files are gitignored.

## Database

- PostgreSQL through TypeORM's `DataSource` and repositories. `synchronize` is always off; entities are the schema source of truth.
- `DatabaseModule` is global: it wires `TypeOrmModule.forRootAsync` from the injected `Configuration` (`DATABASE_URL`), sets `retryAttempts: 1`, and closes the DataSource on shutdown.
- `users` stores identity, bcrypt hash, role, `must_change_password`, timestamps, and `deleted_at`; a partial unique index enforces email uniqueness among active users only.
- `quotes` stores the request inputs (`address`, `monthly_consumption_kwh`, `system_size_kw`, `down_payment`), the currency (`EUR`), the calculated `system_price`, `principal`, `risk_band`, `apr`, the three-offer `offers` JSONB snapshot, `created_at`, `expires_at`, and `owner_id` (foreign key to `users` with `ON DELETE CASCADE`, indexed). Every read filters by the JWT owner.
- Migrations are TypeScript classes in `backend/src/database/migrations/`, registered in `migrations/index.ts` and committed.
- Generate migrations with `yarn db:migrate:dev src/database/migrations/<Name>`, apply them with `yarn db:migrate`, and revert the latest with `yarn db:migrate:revert`. The TypeORM CLI runs through `tsx` because the backend is ESM, using the entrypoint in `backend/scripts/typeorm-data-source.ts` (kept outside `src/` and not compiled into `dist/`). The app and tests use the side-effect-free `createDataSourceOptions()` helper in `src/database/data-source.ts`.
- Local Postgres runs in Docker Compose (`compose.yaml`, `postgres:18-alpine`). The volume targets `/var/lib/postgresql`, the Postgres 18+ path; use `/var/lib/postgresql/data` for 17 and earlier.
- Unit tests do not need Docker. E2E tests use Testcontainers and start one throwaway Postgres container per test file, then run the committed TypeORM migrations.
- The schema starts from scratch; there is no SQLite data to import.

### Starting and resetting the database

```bash
yarn db:up       # start Postgres and wait for health
yarn db:migrate  # apply TypeORM migrations
yarn admin:create  # with ADMIN_FULL_NAME/ADMIN_EMAIL/ADMIN_PASSWORD set
yarn dev
```

Stop it with `yarn db:down` (keeps data) or recreate it with `yarn db:reset`, which drops the volume and applies migrations to a fresh database. Stop the backend first; these commands take the database out from under it. The backend fails fast at startup, naming the database target, if Postgres is unreachable.

## API and Swagger

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Public | Logs in with `{ email, password }`; returns `{ accessToken, tokenType, expiresIn, user }` with `Cache-Control: no-store` |
| `GET` | `/api/v1/users/me` | Authenticated | Returns the caller's profile (no password hash) |
| `PUT` | `/api/v1/users/me/password` | Authenticated | Changes the caller's password (`currentPassword`, `newPassword`); `204` |
| `POST` | `/api/v1/users` | Public | Registers a plain user with `{ fullName, email, password }` (any `role` is ignored; always `user`); returns `{ accessToken, tokenType, expiresIn, user }` with `201` and `Cache-Control: no-store` |
| `DELETE` | `/api/v1/users/:id` | Admin | Soft-deletes a user; `204` |
| `POST` | `/api/v1/users/:id/password-reset` | Admin | Returns a one-time temporary password; sets `mustChangePassword`; `200` with `Cache-Control: no-store` |
| `POST` | `/api/v1/quotes` | Authenticated | Creates and stores a financing quote for the caller; body `{ address, monthlyConsumptionKwh, systemSizeKw, downPayment? }`; returns the quote (EUR) with its `id` and 5/10/15-year offers; `201` |
| `GET` | `/api/v1/quotes` | Authenticated | Returns the caller's quotes, newest-first |
| `GET` | `/api/v1/quotes/:id` | Authenticated | Returns one of the caller's stored quotes; `404` if missing or owned by another user |
| `GET` | `/api/v1/health` | Public | Returns `{ "status": "ok" }` |

Example flow:

```bash
TOKEN=$(curl -s -X POST http://localhost:4000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"<password>"}' | jq -r .accessToken)

curl -s http://localhost:4000/api/v1/users/me \
  -H "Authorization: Bearer $TOKEN"
```

- Every response carries the effective correlation ID in the `X-Correlation-ID` header. The frontend sends one with every request and attaches the bearer token from `sessionStorage` after login.
- Unauthenticated protected requests return `401` with `WWW-Authenticate: Bearer`. Wrong roles and forced password changes return `403`.
- Password hashes, plaintext passwords, and temporary passwords never appear in responses or logs. "Retrieve password" is intentionally not supported; use password reset and change-password instead.
- Swagger UI is at `/api/docs`; OpenAPI JSON is at `/api/docs-json`. Use the **Authorize** button with a `Bearer` access token. Controlled by `SWAGGER_ENABLED` (staging default `true`, production default `false`).

## Tests

```bash
yarn test
yarn test:e2e
```

- Unit tests live under `backend/test/unit/` and do not require Docker. They cover configuration profiles, bcrypt hashing, password policy, user lifecycle, auth provider/service/strategy/guards, quote pricing, and owner-scoped quotes.
- E2E tests live under `backend/test/e2e/` and require Docker: each file starts its own Postgres container through Testcontainers and runs the TypeORM migrations. They cover login/token rejection, role enforcement, forced password change, admin user administration, per-user quote isolation, correlation headers, migrations, repositories, and module wiring. If Docker is not running, the suite fails with an actionable message.
- No tests live under `backend/src/`.

## VS Code debugging

`.vscode/launch.json` contains:

- **Nest: debug (watch)** — F5 starts `yarn start:debug` and attaches to the Nest process.
- **Nest: attach (9229)** — attach after running `yarn --cwd backend start:debug` in a terminal.

Both use the `backend/` directory as their working root and enable source maps.

## Starting a new project

From a fresh clone:

```bash
yarn init:project my-app
yarn install
cp backend/.env.example backend/.env
yarn db:up
yarn db:migrate
ADMIN_FULL_NAME='Admin User' ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='<at-least-12-characters>' yarn admin:create
yarn dev
```

The init script:

- Requires one positional, lowercase npm-safe name (`^[a-z0-9][a-z0-9-]*$`).
- Renames the root README and package, the backend/frontend packages, the HTML title, and the visible App heading.
- Refreshes the root lockfile only; app lockfiles and `.git` are untouched.
- Prints the next steps.

## Deployment

The template assumes separate frontend and backend deployments.

```bash
yarn --cwd backend build
yarn --cwd frontend build
```

- **Frontend:** serve `frontend/dist`; set `VITE_API_BASE_URL` to the API URL at build time. The current UI does not yet handle authentication and will receive `401` from the protected API until the follow-up spec lands.
- **Backend:** start with `node backend/dist/main.js`; set `NODE_ENV=production` (or `staging`) to select the profile, provide `JWT_SECRET` (at least 32 characters, distinct per environment), `DATABASE_URL` (append `?sslmode=require` when TLS is required), and `CORS_ORIGIN` as appropriate. `PORT`, `LOG_LEVEL`, `SWAGGER_ENABLED`, and `QUOTE_EXPIRATION_DAYS` are optional overrides.
- **Secrets:** inject `JWT_SECRET` and database credentials through the platform's secret store; never commit them or reuse the development placeholder. Bcrypt hashes require no key.
- **TLS:** serve the API over HTTPS; bearer tokens must not travel over plain HTTP.
- **Database:** provide a PostgreSQL database in production; do not use the development Compose credentials. Migrations run as an explicit deploy step, not at app startup, so the runtime database role does not need DDL privileges.
- **Migrations:** run migrations from the backend source tree with development dependencies installed — `yarn --cwd backend db:migrate` in the build/CI stage or a dedicated migration job. The script executes `scripts/typeorm-data-source.ts` through `tsx`, so it cannot run from a `dist`-only artifact. `typeorm` is a runtime dependency used by entities/repositories; `tsx` is a development dependency needed only by the migration and admin CLIs under `backend/scripts/`.
- **Bootstrap admin:** after migrations, run `yarn --cwd backend admin:create` once with `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` plus the normal backend environment. The CLI lives at `backend/scripts/create-admin.ts` (outside `src/` and not part of `dist/`, so run it from the source tree with dev dependencies). The command is idempotent when an active admin exists. Deliver the temporary password securely; the admin must change it at first login.
- **Token lifetime:** access tokens are stateless. A short TTL limits the residual validity of tokens belonging to deleted users or after a password reset; production uses 900 seconds, staging 3600 seconds. Token revocation, refresh tokens, and MFA remain follow-ups.

## Specifications

The agreed specifications and phased implementation records live in [`specs/`](specs/):

- [`specs/quotes.md`](specs/quotes.md) — pricing model, data model, API contract, and notes removal.

