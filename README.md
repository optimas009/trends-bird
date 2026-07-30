# Trends Bird Admin

<p align="center">
  Permission-aware e-commerce administration dashboard built with NestJS, PostgreSQL, Prisma, React, and Material UI.
</p>

<p align="center">
  <a href="https://trends-admin-shams.vercel.app">
    <img src="https://img.shields.io/badge/Live-Dashboard-16A34A?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Dashboard">
  </a>


## Overview

Trends Bird Admin is a full-stack dashboard for managing an e-commerce catalog. It covers authentication, permissions, roles, users, shared media, nested categories, brands, attributes, simple products, variable products, variants, inventory, and media attachments.

```text
backend/     NestJS REST API
frontend/    React administration dashboard
postman/     Postman API collection
```

## Live Deployment

| Service | URL |
| --- | --- |
| Admin dashboard | https://trends-admin-shams.vercel.app |
| Backend API | https://trends-bird-api-silk.vercel.app/api |
| Repository | https://github.com/optimas009/trends-bird |

### Test Accounts

| Account | Email | Password | Access |
| --- | --- | --- | --- |
| Super Administrator | `admin@trendsbird.local` | `Admin@12345` | Full access |
| Catalog Manager | `catalog@trendsbird.local` | `Catalog@12345` | Catalog modules only |

The login page does not prefill or display these credentials.

## Technology Stack

| Area | Technology |
| --- | --- |
| Backend | NestJS, TypeScript |
| Database | PostgreSQL, Neon |
| ORM | Prisma |
| Authentication | JWT, rotating refresh cookie, bcrypt, CSRF |
| Media | Cloudinary |
| Frontend | React, TypeScript, Vite, Material UI |
| HTTP client | Axios |
| Deployment | Vercel |
| API testing | Postman |

## Features

- Global authentication and route-level permission guards
- Correct `401`, `403`, validation, not-found, and conflict responses
- Permission-aware navigation and action controls
- Rotating refresh sessions with real server-side logout
- Permission, role, and user administration
- Shared media library with Cloudinary
- Unlimited nested categories with cycle prevention
- Brand, attribute, and attribute-value management
- Simple and variable products
- Variant combinations with independent SKU, price, stock, and media
- Product, variant, and attribute-value media attachments
- Thumbnail selection and gallery ordering
- Server-side pagination, search, filtering, and sorting
- Responsive loading, empty, validation, forbidden, and error states

## Local Setup

### Requirements

- Node.js 24
- npm
- PostgreSQL
- Cloudinary account

On Windows PowerShell, use `npm.cmd` and `npx.cmd` when `.ps1` execution is blocked.

### 1. Clone

```bash
git clone https://github.com/optimas009/trends-bird.git
```

```bash
cd trends-bird
```

### 2. Backend Environment

Copy `backend/.env.example` to `backend/.env`.

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public

PORT=3000
FRONTEND_URL=http://localhost:5173
NODE_ENV=development

JWT_ACCESS_SECRET=replace_with_a_long_random_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=replace_with_a_different_long_random_secret
JWT_REFRESH_EXPIRES_IN=7d

REFRESH_COOKIE_NAME=refresh_token
CSRF_COOKIE_NAME=csrf_token
CSRF_HEADER_NAME=x-csrf-token
BCRYPT_SALT_ROUNDS=12

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLOUDINARY_FOLDER=trends-bird-admin/media

SEED_ADMIN_EMAIL=admin@trendsbird.local
SEED_ADMIN_PASSWORD=Admin@12345
SEED_CATALOG_EMAIL=catalog@trendsbird.local
SEED_CATALOG_PASSWORD=Catalog@12345
```

Never commit `.env` files.

### 3. Install and Prepare Backend

```bash
cd backend
```

```bash
npm install
```

```bash
npx prisma generate
```

```bash
npx prisma migrate deploy
```

```bash
npm run prisma:seed
```

Optional catalog sample data:

```bash
npm run seed:catalog
```

Start the API:

```bash
npm run start:dev
```

Local API:

```text
http://localhost:3000/api
```

### 4. Install and Run Frontend

Open another terminal:

```bash
cd frontend
```

Copy `frontend/.env.example` to `frontend/.env`.

```env
VITE_API_URL=http://localhost:3000/api
VITE_CSRF_COOKIE_NAME=csrf_token
```

```bash
npm install
```

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

## Authentication and Access Control

- Login returns a short-lived JWT access token.
- The frontend stores the access token in `sessionStorage`.
- The refresh token is stored in an HttpOnly cookie.
- Only a refresh-token hash is stored in PostgreSQL.
- Refresh rotates and revokes the previous token.
- Refresh and logout use double-submit CSRF protection.
- Logout revokes the refresh token on the backend.
- Inactive users cannot log in, refresh, or continue using protected routes.
- Current role and permission changes take effect on the next protected request.

Permissions use lowercase `module:action` names:

```text
product:create
media:upload
role:update
```

`watch` controls module visibility. Other actions control the corresponding API operations. The frontend improves usability, but the backend remains the final authority.

## Module Status

| Module | Status |
| --- | --- |
| Authentication | Complete |
| Permission | Complete |
| Role | Complete |
| User | Complete |
| Media | Complete |
| Category | Complete |
| Brand | Complete |
| Attribute | Complete |
| Product and variants | Complete |
| Permission-aware frontend | Complete |


## Design Decisions

- Users cannot change their own role or delete themselves.
- Assigned roles cannot be deleted.
- Category deletion is refused when it would orphan children or products.
- Brands, attributes, values, and media cannot be deleted while in use.
- Product deletion removes variants and attachment records but preserves shared media assets.
- Multi-table product writes use database transactions.
- User deletion is a hard delete.

## Known Notes

- Cloudinary credentials are required for media operations.
- Free serverless/database infrastructure may make the first request after inactivity slightly slower.
- Tests cover core guards and basic application behavior, but not every catalog edge case.
- Rate limiting, audit logging, Docker Compose, and refresh-token-family reuse detection are optional future enhancements.




## Postman

Import:

```text
postman/Trends_Bird_Admin_API.postman_collection.json
```

Set the collection variable `baseUrl` to one of these:

```text
Local:      http://localhost:3000/api
Production: https://trends-bird-api-silk.vercel.app/api
```

Run authentication first and keep Postman cookies enabled. Media upload requests require selecting local files manually.

## Useful Commands

Backend build:

```bash
npm run build
```

Backend tests:

```bash
npm test -- --runInBand
```

Backend end-to-end tests:

```bash
npm run test:e2e -- --runInBand
```

Frontend type check:

```bash
npm run typecheck
```

Frontend build:

```bash
npm run build
```

## Design Decisions

- Users cannot change their own role or delete themselves.
- Assigned roles cannot be deleted.
- Category deletion is refused when it would orphan children or products.
- Brands, attributes, values, and media cannot be deleted while in use.
- Product deletion removes variants and attachment records but preserves shared media assets.
- Multi-table product writes use database transactions.
- User deletion is a hard delete.

## Known Notes

- Cloudinary credentials are required for media operations.
- Free serverless/database infrastructure may make the first request after inactivity slightly slower.
- Tests cover core guards and basic application behavior, but not every catalog edge case.
- Rate limiting, audit logging, Docker Compose, and refresh-token-family reuse detection are optional future enhancements.


