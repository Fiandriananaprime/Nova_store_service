# TESTING — Nova_store_service

## Stack and scope
- TypeScript / Fastify 5 / Prisma, Vitest 5.
- Tests cover store/category/seller store services, business hours, seller provisioning, internal ownership endpoint, admin protection, buyer favorites delegation, and route contracts.
- Verified on 2026-12-16: `npx vitest run` -> **5 files, 35 tests passed**; `npm run build` passes.

## Commands
```bash
npm ci
npx vitest run
npm run build
```

## Test inventory
| File | Coverage |
| --- | --- |
| `tests/store-category-services.test.ts` (new) | Store and category service logic: pagination, ownership/follow rules, category tree/cycle rules, validation and not-found cases with mocked repositories. |
| `tests/route-endpoints.test.ts` (new) | All documented store/category/seller/admin/internal route registrations; admin 401/403/200; seller context 403/400/401/404/200; query/body validation; internal token 401/400/200/503; buyer favorites controller 401/204/200. |
| `tests/seller-provisioning.test.ts` | Existing seller provisioning service tests. |
| `tests/internal-service-auth.test.ts` | Internal token enforcement and public probe paths. |
| `src/middleware/adminRole.test.ts` | Existing admin role predicate tests. |

## Endpoint map covered
- Store: `GET /api/stores`, `GET /api/stores/featured`, `GET /api/stores/:id`, `GET /api/categories`, `GET /api/categories/:id`.
- Buyer: `GET /api/buyer/favorites/stores`, `POST /api/buyer/favorites/stores/:storeId`, `DELETE /api/buyer/favorites/stores/:storeId`.
- Seller: `GET /api/seller/stores`, `GET /api/seller/stores/:id`, `PATCH /api/seller/stores`, `GET|PATCH /api/seller/settings/shipping`, `GET|PATCH /api/seller/store/policies`, `GET /api/seller/followers`, `GET /api/seller/followers/:id` (UUID/page validation).
- Admin: `GET|POST /api/admin/categories`, `PATCH|DELETE /api/admin/categories/:id`, `GET /api/admin/stores`, `GET /api/admin/stores/:id`.
- Internal: `POST /internal/seller-provisioning/stores`, `GET /internal/stores/:storeId/ownership`.

## Environment and test configuration
- `vitest.config.ts` includes `tests/**/*.test.ts` and `src/**/*.test.ts`, excludes `dist`.
- Internal route tests set `INTERNAL_SERVICE_TOKEN` to a test token >= 32 bytes per test; no live DB/gRPC is used.
- Prisma/repositories are replaced with mocks.

## Mocks and isolation
- Service unit tests use repository mocks; route tests use real Fastify routes, schemas, `userContext`, seller/admin/internal middleware, error handler, and stub controllers.
- Fastify apps are closed after each test; env token is restored/deleted as needed.

## Source fixes made while adding tests (real `dev` bugs)
- `src/middleware/userContext.ts`: made the hook `async` (returns `Promise<void>`). On Fastify 5 the previous synchronous one-argument `preHandler` never called `done`/returned a promise, so requests to routes using it hung until timeout.
- `src/routes/seller.route.ts`: added missing leading `/` to `GET /stores/:id` and `PATCH /stores`. Before this, Fastify registered malformed paths `/api/sellerstores/:id` and `/api/sellerstores` instead of the intended `/api/seller/stores/:id` and `/api/seller/stores`.

## Known gaps and limitations
- No real PostgreSQL or gRPC integration; seller provisioning internal calls are mocked.
- Business hours/timezone edge cases are unit-tested around the helper, not across real timezone databases.
- UI is out of scope.

## Coverage method
- No enforced threshold; use `npx vitest run --coverage` after adding the coverage provider.
