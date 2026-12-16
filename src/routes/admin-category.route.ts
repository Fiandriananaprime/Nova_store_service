import type { FastifyInstance } from "fastify";
import type { CategoryController } from "../controller/category.controller.js";
import type { AdminStoreController } from "../controller/admin-store.controller.js";
import { requireAdminRole } from "../middleware/adminRole.js";
import {
    adminStoreIdSchema,
    adminStoreListSchema,
    categoryCreateSchema,
    categoryIdSchema,
    categoryUpdateSchema,
} from "../schema/admin-category.schema.js";

export const AdminCategoryRoute = (
    app: FastifyInstance,
    controller: CategoryController,
    storeController: AdminStoreController,
    option: { prefix: string },
) => {
    app.register((route) => {
        route.addHook("preHandler", requireAdminRole);
        route.get("/admin/categories", controller.findAllAdminCategories.bind(controller));
        route.post("/admin/categories", { schema: categoryCreateSchema }, controller.createCategory.bind(controller));
        route.patch<{ Params: { id: string }; Body: { name?: string; parentId?: string | null; isActive?: boolean } }>(
            "/admin/categories/:id",
            { schema: categoryUpdateSchema },
            controller.updateCategory.bind(controller),
        );
        route.delete<{ Params: { id: string } }>(
            "/admin/categories/:id",
            { schema: categoryIdSchema },
            controller.deactivateCategory.bind(controller),
        );
        route.get("/admin/stores", { schema: adminStoreListSchema }, storeController.list.bind(storeController));
        route.get<{ Params: { id: string } }>("/admin/stores/:id", {
            schema: adminStoreIdSchema,
        }, storeController.get.bind(storeController));
    }, option);
};
