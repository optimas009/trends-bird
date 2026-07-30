# Trends Bird Admin

A full-stack e-commerce administration dashboard built for the Trends Bird Backend Developer Intern assignment. It contains a NestJS REST API and a React administration interface covering authentication, permissions, roles, users, shared media, nested categories, brands, attributes, products, variants, and inventory.

## Technology stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js 24 LTS |
| Database | PostgreSQL |
| Backend | NestJS, TypeScript, Prisma |
| Authentication | JWT access token, rotating refresh token, bcrypt |
| Validation | class-validator and class-transformer |
| Media storage | Cloudinary |
| Frontend | React, TypeScript, Vite, Material UI |
| HTTP client | Axios |
| API testing | Postman |

## Repository structure

```text
.
├── backend/                    NestJS REST API
├── frontend/                   React administration dashboard
├── postman/                    Postman API collection
├── .nvmrc                      Recommended Node.js major version
└── README.md
```

## Prerequisites

- Node.js 24 LTS
- npm
- PostgreSQL
- A Cloudinary account for media upload, thumbnail generation, and deletion

On Windows PowerShell systems that block `npm.ps1` or `npx.ps1`, use `npm.cmd` and `npx.cmd` in place of `npm` and `npx`.

## Environment variables

### Backend

Copy `backend/.env.example` to `backend/.env` and update the values.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT` | API port; defaults to `3000` |
| `FRONTEND_URL` | Comma-separated allowed frontend origins |
| `NODE_ENV` | `development`, `test`, or `production` |
| `JWT_ACCESS_SECRET` | Secret used to sign short-lived access tokens |
| `JWT_ACCESS_EXPIRES_IN` | Access-token lifetime; configured as `15m` by default |
| `JWT_REFRESH_SECRET` | Separate secret used to sign refresh tokens |
| `JWT_REFRESH_EXPIRES_IN` | Refresh-token lifetime; configured as `7d` by default |
| `REFRESH_COOKIE_NAME` | HttpOnly refresh-cookie name |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `CLOUDINARY_FOLDER` | Cloudinary folder used by this application |
| `SEED_ADMIN_EMAIL` | Seeded super-administrator email |
| `SEED_ADMIN_PASSWORD` | Seeded super-administrator password |
| `SEED_CATALOG_EMAIL` | Seeded limited catalog-user email |
| `SEED_CATALOG_PASSWORD` | Seeded limited catalog-user password |
| `CSRF_COOKIE_NAME` | Double-submit CSRF cookie name |
| `CSRF_HEADER_NAME` | Header expected on refresh and logout requests |

Generate long independent JWT secrets before deployment. Never commit `backend/.env`.

### Frontend

Copy `frontend/.env.example` to `frontend/.env` only when the defaults need to change.

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend base URL; defaults to `http://localhost:3000/api` |
| `VITE_CSRF_COOKIE_NAME` | CSRF cookie read by the frontend |

Never commit `frontend/.env`.

## Empty-database setup

### 1. Install backend dependencies

```bash
cd backend
```

```bash
npm install
```

### 2. Configure the backend environment

Create `backend/.env` from `backend/.env.example`, then create the PostgreSQL database referenced by `DATABASE_URL`.

### 3. Generate Prisma Client

```bash
npx prisma generate
```

### 4. Apply committed migrations

For a clean development database:

```bash
npx prisma migrate deploy
```

To create new migrations while developing:

```bash
npx prisma migrate dev
```

### 5. Seed required permissions, roles, and users

```bash
npm run prisma:seed
```

The seed is idempotent and creates every required permission, a super-administrator role, a limited catalog role, and one user for each role.

Optional sample catalog data can be added with:

```bash
npm run seed:catalog
```

The optional catalog seed does not create fake media records because media must correspond to real Cloudinary assets.

### 6. Start the backend

```bash
npm run start:dev
```

The API is available at `http://localhost:3000/api`.

### 7. Install frontend dependencies

Open a second terminal:

```bash
cd frontend
```

```bash
npm install
```

### 8. Start the frontend

```bash
npm run dev
```

Open `http://localhost:5173`.

## Seeded accounts

The values below are the defaults from `.env.example`. Change the environment variables to use different seed credentials.

| Account | Email | Password | Access |
| --- | --- | --- | --- |
| Super administrator | `admin@trendsbird.local` | `Admin@12345` | All permissions |
| Catalog manager | `catalog@trendsbird.local` | `Catalog@12345` | Dashboard and catalog modules only; no permission, role, or user administration |

The login page does not prefill or display these credentials.

## Authentication and token strategy

- Login accepts email and password and returns a short-lived JWT access token.
- The frontend stores the access token in `sessionStorage` and sends it using `Authorization: Bearer <token>`.
- The long-lived refresh token is stored in an HttpOnly cookie and only its SHA-256 hash is stored in PostgreSQL.
- Refresh rotates the refresh token atomically: the previous record is revoked and a replacement is created.
- Refresh and logout use double-submit CSRF protection. A readable CSRF cookie must match the configured CSRF request header.
- Logout revokes the refresh token in PostgreSQL before clearing the cookies.
- The access-token payload contains the user ID, not a frozen permission list. The API loads the current user, active status, role, and permissions on every protected request. Role and permission changes therefore take effect on the next request.
- Inactive users cannot log in, refresh a session, or continue using an access token.
- Password hashes and refresh tokens are never returned by the API.

In development, cookies use `SameSite=Lax` without the `Secure` flag. In production they use `SameSite=None` and `Secure`, so production must use HTTPS.

## Access control

Authentication is global and new routes are protected by default. Public routes opt out explicitly. A second global guard requires every non-public route to declare its permission; missing permission metadata is denied instead of silently allowing access.

Permission names use the normalized `module:action` form, for example:

```text
product:create
media:upload
role:update
```

`watch` controls whether a module appears in navigation. `read`, `create`, `update`, `delete`, `upload`, and `write` control the corresponding API operations. The interface hides or disables unavailable actions, but the backend remains the final authority.

Additional safeguards include:

- Users cannot change their own role or delete their own account.
- Users cannot modify permissions belonging to their own role.
- Changes that would leave no active user able to manage roles are rejected.
- Assigned roles cannot be deleted.
- Inactive roles cannot be assigned to users.

## API response shapes

Successful responses are produced centrally:

```json
{
  "success": true,
  "data": {}
}
```

List endpoints include pagination metadata when applicable.

Errors are also produced centrally:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "fields": {
      "variants.0.stock": ["stock must not be less than 0"]
    }
  }
}
```

Expected bad input returns `400` or `422`, missing records return `404`, conflicts return `409`, missing or invalid authentication returns `401`, and insufficient permissions return `403`.

## Module status

| Module | Status | Highlights |
| --- | --- | --- |
| Authentication | Complete | Login, session, access token, rotating refresh cookie, CSRF, real logout, inactive-user rejection |
| Permission | Complete | Grouped capabilities, standard/custom actions, search, pagination, normalized unique names |
| Role | Complete | Create/update, permission grid, grant-all, individual grants/revocations, continuity guard |
| User | Complete | Required role, search/filter/pagination, activate/deactivate, role changes, self-escalation protection |
| Media | Complete | Single/multiple upload, content validation, thumbnails, metadata, search/filter/pagination, safe deletion |
| Category | Complete | Unlimited nesting, tree endpoint, database-unique slug, cycle prevention, safe deletion |
| Brand | Complete | CRUD, logo attachment, search/filter/pagination, deletion protection |
| Attribute | Complete | All required types, independent value CRUD, colour/image references, usage protection |
| Product | Complete | Simple/variable products, variants, categories, brand, product/variant/value media, thumbnail/gallery ordering, atomic writes |
| Frontend | Complete | Permission-aware navigation/actions, session restoration, single-flight refresh, all required screens and states |

## Important design decisions

### User deletion

User deletion is a hard delete. A user cannot delete their own account. Deletion is rejected when referential constraints would make it unsafe, and role-management continuity is checked transactionally.

### Media deletion

Deletion is refused while an asset is attached to a product, variant, attribute value, category, or brand. The Cloudinary asset and database record are removed together as safely as possible. If Cloudinary deletion fails after the database deletion, the service attempts to restore the database record.

### Category deletion

Deletion is refused when it would orphan child categories or product relationships.

### Brand and attribute deletion

A brand referenced by products cannot be deleted. Attributes and attribute values used by variants cannot be deleted.

### Product deletion

Product variants and attachment records are removed with the product, while shared media assets remain in the media library.

### Product writes

Creation and updates involving products, categories, media, variants, and variant values run in transactions so failed validation does not leave a partially built product.

## Postman collection

Import:

```text
postman/Trends_Bird_Admin_API.postman_collection.json
```

Run the authentication folder first. Keep Postman cookies enabled so the HttpOnly refresh cookie is retained. The collection stores access and CSRF tokens in collection variables and uses `{{baseUrl}}`, which defaults to `http://localhost:3000/api`.

Media upload requests require selecting local files manually after import.

## Testing and quality checks

Backend:

```bash
npm run build
```

```bash
npm test -- --runInBand
```

```bash
npm run test:e2e -- --runInBand
```

Frontend:

```bash
npm run typecheck
```

```bash
npm run build
```

## Known issues and non-required enhancements

- Cloudinary credentials are required for real media operations.
- Automated tests cover core guards and basic application behavior, but they are not a complete end-to-end suite for every catalog edge case.
- Refresh-token family reuse detection, login rate limiting, an audit log, and Docker Compose are not implemented. These are optional enhancements rather than required assignment functionality.
- A deployed frontend, backend, and PostgreSQL instance must still be configured separately for the submission live link.

## Production checklist

- Use long, independent JWT secrets.
- Use HTTPS for both frontend and backend.
- Set `NODE_ENV=production`.
- Set `FRONTEND_URL` to the exact deployed frontend origin.
- Set `VITE_API_URL` to the deployed API URL before building the frontend.
- Use a production PostgreSQL database and run `npm run prisma:migrate`.
- Configure Cloudinary credentials.
- Change the seeded passwords or set deployment-specific seed values.
- Do not commit `.env` files.

## License

This project was created for the Trends Bird Backend Developer Intern assignment.
