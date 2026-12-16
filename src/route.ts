import type { FastifyInstance } from "fastify";
import { StoreRepository } from "./repository/store.repository.js";
import { StoreService } from "./service/store.service.js";
import { StoreController } from "./controller/store.controller.js";
import { StoreRoute } from "./routes/store.route.js";
import { CategoryRepository } from "./repository/category.repository.js";
import { CategoryService } from "./service/category.service.js";
import { CategoryController } from "./controller/category.controller.js";
import { SellerStoreController } from "./controller/sellerStore.controller.js";
import { SellerRoute } from "./routes/seller.route.js";
import { SellerRepository } from "./repository/seller.repository.js";
import { SellerService } from "./service/seller.service.js";
import { SellerProvisioningRepository } from "./repository/seller-provisioning.repository.js";
import { SellerProvisioningService } from "./service/seller-provisioning.service.js";
import { SellerProvisioningController } from "./controller/seller-provisioning.controller.js";
import { internalRoutes } from "./routes/internal.route.js";
import { AdminCategoryRoute } from "./routes/admin-category.route.js";
import { AdminStoreController } from "./controller/admin-store.controller.js";

export const routes = (app: FastifyInstance) => {
    //Dependencies
    const storeRepository = new StoreRepository();
    const categoryRepository = new CategoryRepository();
    const sellerRepository = new SellerRepository()

    //Services
    const storeService = new StoreService(storeRepository);
    const categoryService = new CategoryService(categoryRepository);
    const sellerService = new SellerService(sellerRepository);
    const sellerProvisioningRepository = new SellerProvisioningRepository();
    const sellerProvisioningService = new SellerProvisioningService(sellerProvisioningRepository);

    //Controller
    const storeController = new StoreController(storeService);
    const categoryController = new CategoryController(categoryService);
    const sellerController = new SellerStoreController(storeService, sellerService);
    const sellerProvisioningController = new SellerProvisioningController(sellerProvisioningService);

    StoreRoute(app,storeController,categoryController,{prefix: "/api"})
    AdminCategoryRoute(app, categoryController, new AdminStoreController(storeService), { prefix: "/api" });
    SellerRoute(app,sellerController,storeService,{prefix:"/api/seller"})
    internalRoutes(app, sellerProvisioningController, storeService, { prefix: "/internal" });
};