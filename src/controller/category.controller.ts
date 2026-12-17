import type { FastifyReply, FastifyRequest } from "fastify";
import type { CategoryService } from "../service/category.service.js";

export class CategoryController {
    constructor(
        private readonly categoryService: CategoryService
    ){}

    async findAllCategories(_request: FastifyRequest, reply: FastifyReply){
        const categories = await this.categoryService.findAllCategories()
        return reply.status(200).send(categories)
    }

    async findCategoryById(request: FastifyRequest<{Params:{id: string}}>, reply: FastifyReply){
        const categoryId = request.params.id;
        const category = await this.categoryService.getCategoryById(categoryId);
        return reply.status(200).send(category);
    }

    async findAllAdminCategories(_request: FastifyRequest, reply: FastifyReply) {
        return reply.status(200).send(await this.categoryService.findAllAdminCategories());
    }

    async createCategory(
        request: FastifyRequest<{ Body: { name: string; parentId?: string | null; isActive?: boolean } }>,
        reply: FastifyReply,
    ) {
        return reply.status(201).send(await this.categoryService.createCategory(request.body));
    }

    async updateCategory(
        request: FastifyRequest<{
            Params: { id: string };
            Body: { name?: string; parentId?: string | null; isActive?: boolean };
        }>,
        reply: FastifyReply,
    ) {
        return reply.status(200).send(await this.categoryService.updateCategory(request.params.id, request.body));
    }

    async deactivateCategory(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
        return reply.status(200).send(await this.categoryService.deactivateCategory(request.params.id));
    }
}