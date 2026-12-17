import type { FastifyInstance } from "fastify";
import type { SellerProvisioningController } from "../controller/seller-provisioning.controller.js";
import { requireInternalServiceAuth } from "../middleware/internalServiceAuth.js";
import type { SellerStoreProvisioning } from "../types/seller-provisioning.js";
import type { StoreService } from "../service/store.service.js";

const sellerStoreProvisioningSchema = {
    body: {
        type: "object",
        required: ["userId", "name", "location", "businessType", "email", "phone"],
        properties: {
            userId: { type: "string", format: "uuid" },
            name: { type: "string", minLength: 1, maxLength: 255 },
            location: { type: "string", minLength: 1, maxLength: 255 },
            businessType: { type: "string", enum: ["individual", "company"] },
            email: { type: "string", format: "email", maxLength: 255 },
            phone: { type: "string", minLength: 1, maxLength: 30 },
        },
        additionalProperties: false,
    },
} as const;

export const internalRoutes = (
    app: FastifyInstance,
    controller: SellerProvisioningController,
    storeService: StoreService,
    options: { prefix: string },
) => {
    app.register((router) => {
        router.post<{ Body: SellerStoreProvisioning }>(
            "/seller-provisioning/stores",
            { schema: sellerStoreProvisioningSchema, preHandler: requireInternalServiceAuth },
            controller.provision.bind(controller),
        );
        router.get<{ Params: { userId: string } }>(
            "/users/:userId/store",
            {
                schema: {
                    params: {
                        type: "object",
                        required: ["userId"],
                        additionalProperties: false,
                        properties: { userId: { type: "string", format: "uuid" } },
                    },
                },
                preHandler: requireInternalServiceAuth,
            },
            async (request) => ({
                storeId: await storeService.getStoreIdBySellerId(request.params.userId),
            }),
        );
        router.get<{ Params: { storeId: string }; Querystring: { userId: string } }>(
            "/stores/:storeId/ownership",
            {
                schema: {
                    params: {
                        type: "object",
                        required: ["storeId"],
                        properties: { storeId: { type: "string", format: "uuid" } },
                    },
                    querystring: {
                        type: "object",
                        required: ["userId"],
                        additionalProperties: false,
                        properties: { userId: { type: "string", format: "uuid" } },
                    },
                },
                preHandler: requireInternalServiceAuth,
            },
            async (request) => ({
                owned: await storeService.isStoreOwnedBySeller(request.params.storeId, request.query.userId),
            }),
        );
    }, options);
};
