# Trends Bird Admin

<p align="center">
  Permission-aware e-commerce administration dashboard built with NestJS, PostgreSQL, Prisma, React, and Material UI.
</p>

<p align="center">
  <a href="https://trends-admin-shams.vercel.app">
    <img src="https://img.shields.io/badge/Live-Dashboard-16A34A?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Dashboard">
  </a>


| | URL |
| --- | --- |
| Dashboard | https://trends-admin-shams.vercel.app |
| API base | https://trends-bird-api-silk.vercel.app/api |
| Repository | https://github.com/optimas009/trends-bird |

**Test accounts** (also created by the seed script):

| Account | Email | Password | Access |
| --- | --- | --- | --- |
| Super Administrator | `admin@trendsbird.local` | `Admin@12345` | Every permission |
| Catalog Manager | `catalog@trendsbird.local` | `Catalog@12345` | Dashboard + catalog modules only. No permission, role, or user access — use this account to verify `403` responses |

## Module status

| # | Module | Status |
| --- | --- | --- |
| 1 | Authentication | **Complete** — login, session, rotating refresh token, CSRF, real server-side logout, inactive-user rejection |
| 2 | Permission | **Complete** — module groups with per-action permissions, custom actions, search, pagination, normalized unique names |
| 3 | Role | **Complete** — create with permission set, permission grid, grant-all, per-permission grant/revoke, user counts, continuity guard |
| 4 | User | **Complete** — required explicit role, search/filter/pagination, activate/deactivate, role change, self-escalation prevention, hard delete |
| 5 | Media | **Complete** — single/multi upload, magic-byte content validation, thumbnails, metadata editing, search/filter/pagination, protected deletion |
| 6 | Category | **Complete** — unlimited nesting, tree endpoint, database-level unique slug, cycle rejection, orphan protection |
| 7 | Brand | **Complete** — CRUD, logo from media library, search/pagination/status filter, deletion protection |
| 8 | Attribute | **Complete** — all five types, independent value CRUD, per-attribute value uniqueness, colour/image references, usage protection |
| 9 | Product | **Complete** — simple/variable products, variant combinations, categories, brand, media with thumbnail/gallery ordering, atomic transactional writes |
| — | Frontend | **Complete** — all screens, permission-aware navigation and actions, session restore, single-flight refresh |

No module was skipped or left partial.

## Technology stack

| Area | Choice |
| --- | --- |
| Runtime | **Node.js 24 (current LTS)** — see `.nvmrc` |
| Database | PostgreSQL |
| Backend | NestJS, TypeScript, Prisma (committed migrations) |
| Auth | JWT access token + rotating refresh token, bcrypt password hashing |
| Validation | class-validator / class-transformer (global `ValidationPipe`, whitelist mode) |
| Media storage | Cloudinary (upload, thumbnail derivation, deletion) |
| Frontend | React, TypeScript, Vite, Material UI, Axios |
| API collection | Postman (`postman/Trends_Bird_Admin_API.postman_collection.json`) |

## Repository structure

```text
.
├── backend/        NestJS REST API (src/<module> per feature: controller, service, dto/)
├── frontend/       React administration dashboard
├── postman/        Postman collection covering every route
├── .nvmrc          Node version
└── README.md
```

Each backend module keeps routing (`*.controller.ts`), business logic (`*.service.ts`), and input validation (`dto/`) in separate files under its own folder.

## Getting started (empty database → working app)

Prerequisites: Node.js 24, npm, PostgreSQL, and a Cloudinary account (needed only for media upload/delete; everything else runs without it).

> On Windows PowerShell setups that block `npm.ps1`/`npx.ps1`, use `npm.cmd` / `npx.cmd`.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # then edit DATABASE_URL, JWT secrets, Cloudinary keys
```

Create the PostgreSQL database referenced by `DATABASE_URL`, then:

```bash
npx prisma generate         # generate the Prisma client
npx prisma migrate deploy   # apply the committed migrations
npm run prisma:seed         # seed permissions, roles, and the two users
npm run start:dev           # API at http://localhost:3000/api
```

The seed is **idempotent** — it can be re-run safely. It creates all 41 assignment permissions, the Super Administrator role holding all of them, the limited Catalog Manager role, and one user for each (credentials above, overridable via `SEED_*` variables).

Optional sample catalog data (categories, brands, attributes, products):

```bash
npm run seed:catalog
```

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

The frontend defaults to `http://localhost:3000/api`; override with `VITE_API_URL` if needed.

## Environment variables

No secrets are committed. `backend/.env.example` and `frontend/.env.example` list every variable with placeholder values.

### Backend

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT` | API port (default `3000`) |
| `FRONTEND_URL` | Comma-separated allowed CORS origins |
| `NODE_ENV` | `development`, `test`, or `production` |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Independent signing secrets for the two token types |
| `JWT_ACCESS_EXPIRES_IN` | Access-token lifetime, default `15m` (accepted range 10–15 minutes, enforced at startup) |
| `JWT_REFRESH_EXPIRES_IN` | Refresh-token lifetime, default `7d` (accepted range 7–30 days, enforced at startup) |
| `REFRESH_COOKIE_NAME` / `CSRF_COOKIE_NAME` / `CSRF_HEADER_NAME` | Cookie and header names for the refresh/CSRF flow |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost (validated 4–15, default 12) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` / `CLOUDINARY_FOLDER` | Media storage |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_CATALOG_EMAIL` / `SEED_CATALOG_PASSWORD` | Seeded account credentials |

### Frontend

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL (default `http://localhost:3000/api`) |
| `VITE_CSRF_COOKIE_NAME` | CSRF cookie the frontend echoes back as a header |

## Token strategy

A deliberate **hybrid** of the two options in the assignment, taking the stronger property of each:

- The **access token** (JWT, 15 min) is returned in the login/refresh response body and sent as an `Authorization: Bearer` header. The frontend keeps it in `sessionStorage`, never in a long-lived cookie.
- The **refresh token** (JWT, 7 days) is set as an **HttpOnly cookie** scoped to `/api/auth`, so it is invisible to JavaScript. Only its **SHA-256 hash** is stored in PostgreSQL, so a database leak does not leak usable tokens.
- **Rotation:** every refresh atomically revokes the previous token record and issues a replacement inside a transaction. A revoked or already-used token is rejected with `401`.
- **Real logout:** `POST /auth/logout` revokes the refresh token in the database before clearing cookies. The old token stops working immediately (verifiable in Postman).
- **CSRF:** because the refresh token lives in a cookie, `refresh` and `logout` are protected by a double-submit CSRF token (readable cookie + matching request header, compared in constant time) plus an Origin allowlist. CORS is configured with `credentials: true` and an explicit origin list.
- **Live permissions, not frozen claims:** the access-token payload carries only the user id. Every protected request re-loads the user, active flag, role, and permissions from the database. **Role or permission changes therefore take effect on the very next request**, not the next refresh — and deactivating a user immediately invalidates their outstanding access tokens too.
- Wrong email and wrong password return the identical `401` message. No response anywhere contains a password hash or a refresh token.
- Cookies use `SameSite=Lax` in development and `SameSite=None; Secure` in production (HTTPS required).

## Access control

Permissions are named `module:action` in lower case (`product:create`, `media:upload`). A user holds exactly one role; a role holds many permissions.

Enforcement is **backend-first and fail-closed**, via three global guards in order:

1. **`AccessTokenGuard`** — registered globally, so every new route is authenticated *by default*. Only `login`, `refresh`, and `logout` opt out with an explicit `@Public()` decorator. Missing, malformed, expired, or wrongly-signed tokens and inactive accounts all return `401`.
2. **`PermissionGuard`** — reads the permission each route declares via `@RequirePermissions(...)` and compares it against the user's role. A valid token without the required permission returns `403`. **A route that declares no permission is rejected with `403` rather than allowed** — forgetting the decorator fails safe. The only exception is `GET /auth/session`, explicitly marked `@AuthenticatedOnly()`.
3. **`CsrfGuard`** — protects the two cookie-authenticated state-changing routes.

Every route in the codebase carries a permission: file upload (`media:upload`), nested attribute-value routes, role-permission assignment (`role:update`), and permission/role/user creation are all guarded. The frontend hides or disables actions the user lacks (driven by the flat permission list from `/auth/session`), but that is convenience only — the API is the authority.

Additional safeguards:

- A user cannot change their own role, edit their own role's permissions, or delete their own account (self-escalation prevention).
- Changes that would leave **no active user able to manage roles** (e.g. stripping `role:update` from the only role holding it) are rejected with `409`, checked transactionally under a Postgres advisory lock.
- Roles still assigned to users cannot be deleted; inactive roles cannot be assigned.

### Seeded permission matrix

`dashboard:watch`, plus `watch / create / read / update / delete` for **permission, role, user, category, brand, attribute, product**, and `watch / read / upload / write / delete` for **media** — 41 permissions total, each under its module group. `watch` drives sidebar visibility; the other actions gate the corresponding API operations.

## API routes

All routes are prefixed with `/api`. Query parameters for lists: `page`, `limit`, `search`, plus module-specific filters and sorting.

| Module | Routes | Permission |
| --- | --- | --- |
| Auth | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` | public (refresh/logout CSRF-protected) |
| | `GET /auth/session` — current user, role, flat permission list | any authenticated user |
| Dashboard | `GET /` | `dashboard:watch` |
| Permission | `POST /permission-groups` (group + ticked actions in one step), `GET /permission-groups` (grouped by module, search + pagination), `GET /permission-groups/:id`, `PATCH /permission-groups/:id` (add/remove/rename actions), `DELETE /permission-groups/:id` | `permission:*` |
| Role | `POST /roles` (with permission set or `grantAll`), `GET /roles` (search, pagination, per-role user count), `GET /roles/:id` (full permission set), `PATCH /roles/:id`, `DELETE /roles/:id`, `POST /roles/:id/permissions/:permissionId`, `DELETE /roles/:id/permissions/:permissionId`, `POST /roles/:id/grant-all` | `role:*` (assignment routes: `role:update`) |
| User | `POST /users`, `GET /users` (search by name/email, role + status filters), `GET /users/:id`, `PATCH /users/:id` (incl. role change and `isActive` toggle), `DELETE /users/:id` | `user:*` |
| Media | `POST /media/upload` (multipart `files`, 1–10 files per request), `GET /media` (search, type filter, pagination), `GET /media/:id`, `PATCH /media/:id` (alt text, title), `DELETE /media/:id` | `media:upload/read/write/delete` |
| Category | `POST /categories`, `GET /categories`, `GET /categories/tree` (nested tree), `GET /categories/:id`, `PATCH /categories/:id`, `DELETE /categories/:id` | `category:*` |
| Brand | `POST /brands`, `GET /brands` (search, status filter, pagination), `GET /brands/:id`, `PATCH /brands/:id`, `DELETE /brands/:id` | `brand:*` |
| Attribute | `POST /attributes`, `GET /attributes`, `GET /attributes/:id`, `PATCH /attributes/:id`, `DELETE /attributes/:id`, `POST /attributes/:id/values`, `PATCH /attributes/:id/values/:valueId`, `DELETE /attributes/:id/values/:valueId` | `attribute:*` |
| Product | `POST /products` (atomic create with categories, media, variants), `GET /products` (search by name/SKU, category/brand/status/type filters, sorting), `GET /products/:id` (full edit payload), `PATCH /products/:id`, `DELETE /products/:id` | `product:*` |

## Response shapes

One success shape and one error shape, produced centrally by a response interceptor and a global exception filter. No stack traces, raw database errors, or internal paths ever reach a response.

```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }
```

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "fields": { "variants.0.stock": ["stock must not be less than 0"] }
  }
}
```

Status codes: `400` validation and predictable bad input, `401` authentication, `403` permission/CSRF, `404` missing record, `409` conflicts (duplicate slug/SKU, protected delete). Predictable bad input never produces a `500`.

## Notable design decisions

- **Permission deletion — cascade, by design.** Removing an action from a group (or deleting a group) deletes the permission rows, and the database cascades the corresponding role links (`RolePermission` has `onDelete: Cascade`). Roles are never left pointing at permissions that no longer exist. The role-management continuity guard runs inside the same transaction, so a cascade that would strip `role:update` from the last capable role is rejected instead.
- **Role changes are immediate.** Because permissions are resolved from the database per request (see Token strategy), a revoked permission takes effect on the holder's next request.
- **User deletion is a hard delete.** Self-deletion is blocked, and the continuity guard prevents deleting the last user able to manage roles. Blocked by `409` if referential constraints make it unsafe.
- **Media deletion is refused while attached** to any product, variant, attribute value, category, or brand (also enforced by `onDelete: Restrict` in the database). On a permitted delete, the database record and the Cloudinary asset are removed together; if the remote delete fails, the record is restored. Media is a shared library: one asset can be attached to many products — re-uploading is never required.
- **Category deletion is refused** while the category has children or product links; re-parenting that would create a cycle is rejected by walking the ancestor chain.
- **Brand / attribute deletion is refused** while products or variants reference them.
- **Product deletion cascades attachments, not assets:** variants, category links, and media *attachments* are deleted with the product; the media *assets* survive in the library.
- **Simple vs variable is enforced both ways:** a price/stock on a variable product and a variant on a simple product are both rejected — in the DTO/service layer and again by database `CHECK` constraints.
- **Thumbnail invariant in the database:** partial unique indexes guarantee at most one thumbnail per product and per variant; the service requires exactly one when media is attached. Attribute-value media can never be a thumbnail.
- **Multi-table writes are transactional.** Product create/update runs in a single transaction with an advisory lock for SKU uniqueness under concurrency; failed variant validation leaves no half-built product.
- **Upload validation trusts bytes, not names:** the file's magic bytes are sniffed server-side; the detected mime type is checked against the allow-list and persisted. File extension and client-supplied content type are ignored. Size limits apply per file.
- **Variant combinations** are generated in the frontend (cartesian product of the chosen attribute values) and validated server-side: same attribute set across variants, no duplicate combinations (also a DB unique constraint), and every referenced attribute value must exist.

## Postman collection

```text
postman/Trends_Bird_Admin_API.postman_collection.json
```

95 requests in 10 folders covering every route, including negative cases: `403` probes with the catalog user, inactive-user login rejection, cycle rejection, duplicate slug/SKU/combination rejection, protected-delete conflicts, and a cleanup + logout folder.

Run the **Authentication** folder first — it stores the access and CSRF tokens in collection variables. Keep Postman cookies enabled so the HttpOnly refresh cookie is retained. `{{baseUrl}}` defaults to `http://localhost:3000/api`; point it at the live API to test the deployment. Media uploads need a local file selected after import.

## Tests and quality checks

```bash
# backend
npm run build
npm test -- --runInBand        # unit tests, incl. permission-guard fail-closed behaviour and CSRF guard
npm run test:e2e -- --runInBand

# frontend
npm run typecheck
npm run build
```


## Known issues and assumptions

- Cloudinary credentials are required for real media upload/delete; thumbnails are Cloudinary-derived transformation URLs rather than separately stored files.
- The standard action checklist (`create, read, update, delete, watch, upload, write, approve, status`) is presented by the frontend; the backend accepts any normalized lowercase action, which is what also enables custom actions. `approve`/`status` are available but unused by the seeded modules.
- Uploading a single file uses the same multipart `files` field as multi-file upload (1 file is simply a batch of one).
- Deactivating a user does not proactively revoke their stored refresh token; the token is rejected at use time by the active-flag check, so the required behaviour (no login, no refresh) still holds.
- Automated tests focus on the access-control guards and application smoke tests, not every catalog edge case.

## Security notes for production

Use long, independent JWT secrets; serve both apps over HTTPS with `NODE_ENV=production`; set `FRONTEND_URL` to the exact deployed origin and `VITE_API_URL` before building; change the seeded passwords via the `SEED_*` variables; never commit `.env` files.

