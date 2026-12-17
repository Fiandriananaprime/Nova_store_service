import Fastify from "fastify";
import { describe, expect, it, vi } from "vitest";

import { StoreRoute } from "../src/routes/store.route.js";
import { SellerRoute } from "../src/routes/seller.route.js";
import { internalRoutes } from "../src/routes/internal.route.js";
import { AdminCategoryRoute } from "../src/routes/admin-category.route.js";
import { userContext } from "../src/middleware/userContext.js";
import { AppError } from "../src/errorHandler/AppError.js";
import { StoreController } from "../src/controller/store.controller.js";

const INTERNAL_TOKEN = "test-internal-service-token-with-more-than-32-bytes";

function registerErrorHandler(app: ReturnType<typeof Fastify>) {
  app.setErrorHandler((error: any, _request, reply) => {
    if (error.validation) {
      return reply.code(400).send({ error: { code: "VALIDATION_ERROR" } });
    }
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({ error: { code: error.code, message: error.message } });
    }
    if (error instanceof Error && error.message === "Store not found") {
      return reply.code(404).send({ error: { code: "STORE_NOT_FOUND", message: error.message } });
    }
    return reply.code(500).send({ error: { code: "INTERNAL_SERVER_ERROR" } });
  });
}

async function buildRouteApp() {
  const app = Fastify();
  registerErrorHandler(app);
  app.addHook("preHandler", userContext);
  const calls: string[] = [];
  const stub = new Proxy(
    {},
    {
      get: (_target, property) => {
        const handler = String(property);
        return async (_request: unknown, reply: any) => {
          calls.push(handler);
          return reply.status(200).send({ ok: true, handler });
        };
      },
    },
  );
  const storeService = {
    findStoreByIdAndSellerId: vi.fn(async (storeId: string, sellerId: string) =>
      storeId === "store-1" && sellerId === "seller-1" ? { id: "store-1" } : null,
    ),
    isStoreOwnedBySeller: vi.fn(async (storeId: string, userId: string) => storeId === "store-1" && userId === "seller-1"),
    getStoreIdBySellerId: vi.fn(async (userId: string) =>
      userId === "22222222-2222-4222-8222-222222222222" ? "store-1" : null,
    ),
  };
  StoreRoute(app, stub as any, stub as any, { prefix: "/api" });
  SellerRoute(app, stub as any, storeService as any, { prefix: "/api/seller" });
  AdminCategoryRoute(app, stub as any, stub as any, { prefix: "/api" });
  internalRoutes(app, stub as any, storeService as any, { prefix: "/internal" });
  await app.ready();
  return { app, calls, storeService };
}

describe("Store service endpoint contract", () => {
  it("registers every documented store, category, seller, admin, and internal endpoint", async () => {
    const { app } = await buildRouteApp();
    const expected: Array<[string, string]> = [
      ["GET", "/api/stores"],
      ["GET", "/api/stores/featured"],
      ["GET", "/api/stores/:id"],
      ["GET", "/api/buyer/favorites/stores"],
      ["POST", "/api/buyer/favorites/stores/:storeId"],
      ["DELETE", "/api/buyer/favorites/stores/:storeId"],
      ["GET", "/api/categories"],
      ["GET", "/api/categories/:id"],
      ["GET", "/api/seller/stores"],
      ["GET", "/api/seller/stores/:id"],
      ["PATCH", "/api/seller/stores"],
      ["GET", "/api/seller/settings/shipping"],
      ["PATCH", "/api/seller/settings/shipping"],
      ["GET", "/api/seller/store/policies"],
      ["PATCH", "/api/seller/store/policies"],
      ["GET", "/api/seller/followers"],
      ["GET", "/api/seller/followers/:id"],
      ["GET", "/api/admin/categories"],
      ["POST", "/api/admin/categories"],
      ["PATCH", "/api/admin/categories/:id"],
      ["DELETE", "/api/admin/categories/:id"],
      ["GET", "/api/admin/stores"],
      ["GET", "/api/admin/stores/:id"],
      ["POST", "/internal/seller-provisioning/stores"],
      ["GET", "/internal/stores/:storeId/ownership"],
      ["GET", "/internal/users/:userId/store"],
    ];
    for (const [method, url] of expected) {
      expect(app.hasRoute({ method: method as any, url }), `${method} ${url}`).toBe(true);
    }
    await app.close();
  });

  it("enforces administrative access on admin category and store endpoints", async () => {
    const { app } = await buildRouteApp();

    const anonymous = await app.inject({ method: "GET", url: "/api/admin/stores" });
    expect(anonymous.statusCode).toBe(401);

    const buyer = await app.inject({
      method: "GET",
      url: "/api/admin/stores",
      headers: { "x-user-id": "user-1", "x-user-role": "buyer" },
    });
    expect(buyer.statusCode).toBe(403);

    const admin = await app.inject({
      method: "GET",
      url: "/api/admin/stores",
      headers: { "x-user-id": "admin-1", "x-user-role": "admin" },
    });
    expect(admin.statusCode).toBe(200);
    await app.close();
  });

  it("enforces seller store context on seller settings endpoints", async () => {
    const { app } = await buildRouteApp();

    const buyer = await app.inject({
      method: "GET",
      url: "/api/seller/settings/shipping",
      headers: { "x-user-id": "user-1", "x-user-role": "buyer", "x-store-id": "store-1" },
    });
    expect(buyer.statusCode).toBe(403);

    const missingStore = await app.inject({
      method: "GET",
      url: "/api/seller/settings/shipping",
      headers: { "x-user-id": "seller-1", "x-user-role": "seller" },
    });
    expect(missingStore.statusCode).toBe(400);

    const missingUser = await app.inject({
      method: "GET",
      url: "/api/seller/settings/shipping",
      headers: { "x-user-role": "seller", "x-store-id": "store-1" },
    });
    expect(missingUser.statusCode).toBe(401);

    const foreignStore = await app.inject({
      method: "GET",
      url: "/api/seller/settings/shipping",
      headers: { "x-user-id": "seller-2", "x-user-role": "seller", "x-store-id": "store-1" },
    });
    expect(foreignStore.statusCode).toBe(404);

    const ownedStore = await app.inject({
      method: "GET",
      url: "/api/seller/settings/shipping",
      headers: { "x-user-id": "seller-1", "x-user-role": "seller", "x-store-id": "store-1" },
    });
    expect(ownedStore.statusCode).toBe(200);
    await app.close();
  });

  it("validates seller follower and admin category payloads", async () => {
    const { app } = await buildRouteApp();

    const badFollowerId = await app.inject({
      method: "GET",
      url: "/api/seller/followers/not-a-uuid",
      headers: { "x-user-id": "seller-1", "x-user-role": "seller", "x-store-id": "store-1" },
    });
    expect(badFollowerId.statusCode).toBe(400);

    const badPagination = await app.inject({
      method: "GET",
      url: "/api/seller/followers?page=0",
      headers: { "x-user-id": "seller-1", "x-user-role": "seller", "x-store-id": "store-1" },
    });
    expect(badPagination.statusCode).toBe(400);

    const badCategory = await app.inject({
      method: "POST",
      url: "/api/admin/categories",
      headers: { "x-user-id": "admin-1", "x-user-role": "admin" },
      payload: { name: "" },
    });
    expect(badCategory.statusCode).toBe(400);
    await app.close();
  });

  it("protects internal provisioning and ownership endpoints", async () => {
    process.env["INTERNAL_SERVICE_TOKEN"] = INTERNAL_TOKEN;
    const { app } = await buildRouteApp();
    const validProvision = {
      userId: "11111111-1111-4111-8111-111111111111",
      name: "Shop",
      location: "Antananarivo",
      businessType: "individual",
      email: "seller@example.com",
      phone: "+261340000001",
    };

    const noToken = await app.inject({
      method: "POST",
      url: "/internal/seller-provisioning/stores",
      payload: validProvision,
    });
    expect(noToken.statusCode).toBe(401);

    const badBody = await app.inject({
      method: "POST",
      url: "/internal/seller-provisioning/stores",
      headers: { "x-internal-service-token": INTERNAL_TOKEN },
      payload: {},
    });
    expect(badBody.statusCode).toBe(400);

    const provisioned = await app.inject({
      method: "POST",
      url: "/internal/seller-provisioning/stores",
      headers: { "x-internal-service-token": INTERNAL_TOKEN },
      payload: validProvision,
    });
    expect(provisioned.statusCode).toBe(200);

    const ownership = await app.inject({
      method: "GET",
      url: "/internal/stores/11111111-1111-4111-8111-111111111111/ownership?userId=22222222-2222-4222-8222-222222222222",
      headers: { "x-internal-service-token": INTERNAL_TOKEN },
    });
    expect(ownership.statusCode).toBe(200);
    expect(ownership.json()).toEqual({ owned: false });

    const invalidQuery = await app.inject({
      method: "GET",
      url: "/internal/stores/11111111-1111-4111-8111-111111111111/ownership?userId=bad",
      headers: { "x-internal-service-token": INTERNAL_TOKEN },
    });
    expect(invalidQuery.statusCode).toBe(400);

    const sellerStore = await app.inject({
      method: "GET",
      url: "/internal/users/22222222-2222-4222-8222-222222222222/store",
      headers: { "x-internal-service-token": INTERNAL_TOKEN },
    });
    expect(sellerStore.statusCode).toBe(200);
    expect(sellerStore.json()).toEqual({ storeId: "store-1" });
    await app.close();
  });

  it("fails closed when the internal service token is missing", async () => {
    delete process.env["INTERNAL_SERVICE_TOKEN"];
    const { app } = await buildRouteApp();
    const response = await app.inject({
      method: "GET",
      url: "/internal/stores/11111111-1111-4111-8111-111111111111/ownership?userId=22222222-2222-4222-8222-222222222222",
    });
    expect(response.statusCode).toBe(503);
    await app.close();
  });

  it("enforces buyer identity and delegates store follow operations", async () => {
    const storeService = {
      getFollowedStores: vi.fn(async () => [{ id: "store-1" }]),
      followStore: vi.fn(async () => undefined),
      unfollowStore: vi.fn(async () => undefined),
    };
    const controller = new StoreController(storeService as any);
    const makeReply = () => {
      const state: { statusCode?: number; body?: unknown } = {};
      const reply = {
        state,
        status(code: number) {
          state.statusCode = code;
          return {
            send(body?: unknown) {
              state.body = body;
              return reply;
            },
          };
        },
        code(status: number) {
          state.statusCode = status;
          return {
            send(body?: unknown) {
              state.body = body;
              return reply;
            },
          };
        },
      };
      return reply as any;
    };

    const anonymousReply = makeReply();
    await controller.followStore({ params: { storeId: "store-1" }, userId: null } as any, anonymousReply);
    expect(anonymousReply.state.statusCode).toBe(401);
    expect(storeService.followStore).not.toHaveBeenCalled();

    const followReply = makeReply();
    await controller.followStore({ params: { storeId: "store-1" }, userId: "user-1" } as any, followReply);
    expect(followReply.state.statusCode).toBe(204);
    expect(storeService.followStore).toHaveBeenCalledWith("store-1", "user-1");

    const unfollowReply = makeReply();
    await controller.unfollowStore({ params: { storeId: "store-1" }, userId: "user-1" } as any, unfollowReply);
    expect(unfollowReply.state.statusCode).toBe(204);
    expect(storeService.unfollowStore).toHaveBeenCalledWith("store-1", "user-1");

    const listReply = makeReply();
    await controller.getFollowedStores({ userId: "user-1" } as any, listReply);
    expect(listReply.state.statusCode).toBe(200);
    expect(storeService.getFollowedStores).toHaveBeenCalledWith("user-1");
  });
});
