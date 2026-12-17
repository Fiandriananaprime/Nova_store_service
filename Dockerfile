FROM node:22-alpine AS build

WORKDIR /app

ARG NODE_AUTH_TOKEN

COPY package*.json ./

RUN --mount=type=cache,target=/root/.npm \
	echo "@Fiandriananaprime:registry=https://npm.pkg.github.com" > .npmrc \
	&& echo "//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}" >> .npmrc \
	&& npm ci \
	&& rm -f .npmrc

COPY prisma ./prisma
COPY prisma7.config.ts ./

RUN DATABASE_URL="postgresql://postgres:postgres@localhost:5432/nova_build" npx prisma generate --config=prisma7.config.ts

COPY src ./src
COPY tsconfig.json ./

RUN npm run build


FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3004

ARG NODE_AUTH_TOKEN

COPY package*.json ./

RUN --mount=type=cache,target=/root/.npm \
	echo "@Fiandriananaprime:registry=https://npm.pkg.github.com" > .npmrc \
	&& echo "//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}" >> .npmrc \
	&& npm ci --include=dev \
	&& rm -f .npmrc

COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma7.config.ts ./prisma7.config.ts
COPY --from=build /app/src/client/grpc/proto ./dist/client/grpc/proto
COPY --from=build /app/src/generated/prisma ./dist/generated/prisma

EXPOSE 3004

CMD ["sh", "-c", ": \"${DATABASE_URL:?DATABASE_URL is required}\" && npx prisma migrate deploy --config=prisma7.config.ts && exec node dist/server.js"]