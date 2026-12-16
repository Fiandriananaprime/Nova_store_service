import type { FastifyReply, FastifyRequest } from "fastify";
import type { SellerProvisioningService } from "../service/seller-provisioning.service.js";
import type { SellerStoreProvisioning } from "../types/seller-provisioning.js";

export class SellerProvisioningController {
    constructor(private readonly service: SellerProvisioningService) {}

    async provision(
        request: FastifyRequest<{ Body: SellerStoreProvisioning }>,
        reply: FastifyReply,
    ) {
        const store = await this.service.provision(request.body);
        return reply.status(200).send(store);
    }
}
