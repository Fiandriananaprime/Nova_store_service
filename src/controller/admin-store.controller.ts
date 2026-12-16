import type { FastifyReply, FastifyRequest } from "fastify";
import type { StoreService } from "../service/store.service.js";

type AdminStoreQuery = { page?: number; limit?: number; search?: string };

export class AdminStoreController {
    constructor(private readonly service: StoreService) {}

    async list(request: FastifyRequest<{ Querystring: AdminStoreQuery }>, reply: FastifyReply) {
        return reply.send(await this.service.listAdminStores(
            request.query.page ?? 1,
            request.query.limit ?? 20,
            request.query.search,
        ));
    }

    async get(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        return reply.send(await this.service.getAdminStore(request.params.id));
    }
}
