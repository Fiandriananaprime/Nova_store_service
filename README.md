# NovaMarket Store Service

![Node.js 22](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Fastify 5](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white) ![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![gRPC](https://img.shields.io/badge/gRPC-244C5A?logo=grpc&logoColor=white)

Storefront, seller-store, and store-category service. Built with Node.js, TypeScript, Fastify, Prisma, PostgreSQL, and gRPC.

## Responsibilities

- Store discovery, details, and featured-store listing.
- Store follow/unfollow operations.
- Category listing and category details.
- Seller store management and store ownership data used by internal services.
- gRPC integration for trusted backend-to-backend lookups.

## Main API groups

- `/stores`: list stores, read store details, and retrieve featured stores.
- `/stores/:id/follow`: follow or unfollow a store.
- `/categories`: list categories and retrieve a category.
- Internal gRPC: store-related data for other NovaMarket services.

Route registration and exact prefixes are defined in `src/routes/store.route.ts` and `src/route.ts`.

## Requirements

- Node.js 22+
- npm
- PostgreSQL
- gRPC connectivity to authorized NovaMarket services

## Local setup

```bash
npm ci
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

Build, tests, and production migrations:

```bash
npm run build
npm run test:run
npm run prisma:deploy
npm start
```

Configure the listening port with `PORT`.

## Configuration

Set `DATABASE_URL`, `PORT`, `SERVICE_VERSION`, and `GIT_COMMIT`. Configure the shared `INTERNAL_SERVICE_TOKEN` and gRPC address/certificates where required. Never expose internal gRPC endpoints publicly or commit credentials.

## Project layout

- `src/routes/` and `src/controller/`: HTTP API.
- `src/repository/`: persistence.
- `src/grpc/`: internal gRPC server/client.
- `src/middleware/userContext.ts`: gateway identity context.
- `prisma/`: schema and migrations.

## CI

GitHub Actions installs private npm packages, generates Prisma Client, compiles TypeScript, and runs tests. CI requires package read permissions for the private NovaMarket packages.
