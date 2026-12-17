import { StoreNotFoundError } from "../errorHandler/StoreError.js";
import type { StoreRepository } from "../repository/store.repository.js";
import type { Store, StoreSettings, StoreSettingUpdate, StoreSummary } from "../types/store.js";
import type { role } from "../types/userRole.js";
import { getSellerBusinessDetails } from "../client/grpc/seller.client.js";
import { InvalidCredentials } from "../errorHandler/InvalidCredentials.js";
import { AppError } from "../errorHandler/AppError.js";

export class StoreService {
    constructor(
        private readonly storeRepository: StoreRepository
    ){}

    getFollowedStores(userId: string): Promise<Store[]> {
        return this.storeRepository.getFollowedStores(userId);
    }

    async findAllStores(
        page = 1,
        limit = 10,
        search = "",
        location?: string
    ){
        const products = await this.storeRepository.findStores(search,page,limit,location);

        return products
    }

    async listAdminStores(page = 1, limit = 20, search?: string) {
        if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
            throw new AppError("VALIDATION_ERROR", 400, "page must be positive and limit must be between 1 and 100");
        }
        return this.storeRepository.findAdminStores({
            page,
            limit,
            ...(search === undefined ? {} : { search }),
        });
    }

    async getAdminStore(id: string) {
        const store = await this.storeRepository.findAdminStore(id);
        if (!store) throw new StoreNotFoundError();
        return store;
    }

    async listStoreFollowers(storeId: string, page = 1, limit = 20) {
        if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
            throw new AppError("VALIDATION_ERROR", 400, "page must be positive and limit must be between 1 and 100");
        }
        return this.storeRepository.findStoreFollowers(storeId, page, limit);
    }

    async getStoreFollower(storeId: string, userId: string) {
        const follower = await this.storeRepository.findStoreFollower(storeId, userId);
        if (!follower) throw new AppError("FOLLOWER_NOT_FOUND", 404, "Follower not found");
        return follower;
    }

    isStoreOwnedBySeller(storeId: string, sellerId: string) {
        return this.storeRepository.isStoreOwnedBySeller(storeId, sellerId);
    }

    async getStoreIdBySellerId(sellerId: string): Promise<string> {
        const storeId = await this.storeRepository.findStoreIdByUserId(sellerId);
        if (!storeId) throw new StoreNotFoundError();
        return storeId;
    }

    async findStoreById(id: string, userId: string | null,role:role) : Promise<Store | StoreSettings>{
        const store = await this.storeRepository.getStoreById(id,userId,role);

        if(!store) throw new StoreNotFoundError()
        if(role == "SELLER"){
            if(!userId) throw new InvalidCredentials("Seller not authenticated")
            const detail = await getSellerBusinessDetails(userId);

            return {
                ...store,
                taxId: detail.taxId,
                registrationNumber:detail.registrationNumber,
                businessType:detail.businessType
            }
        }
        return store
    }

    async getFeaturedStore() {
        const store = await this.storeRepository.getFeaturedStore();
        return store;
    }

    async followStore(storeId: string, userId: string) {
        const store = await this.storeRepository.getStoreById(storeId, userId,"BUYER");
        if (!store) throw new StoreNotFoundError();

        await this.storeRepository.followStore(storeId, userId);
    }

    async unfollowStore(storeId: string, userId: string) {
        const store = await this.storeRepository.getStoreById(storeId, userId,"BUYER");
        if (!store) throw new StoreNotFoundError();
        await this.storeRepository.unfollowStore(storeId, userId);
    }

    async getStoreBySellerId(sellerId: string): Promise<StoreSummary[]> {
        const store = await this.storeRepository.getStoreBySellerId(sellerId);
        return store;
    }

    async updateByIdAndSellerId(storeId: string, sellerId: string, updateData: StoreSettingUpdate): Promise<StoreSettings> {
        const updatedStore = await this.storeRepository.updateByIdAndSellerId(storeId, sellerId, updateData);
        if(!updatedStore) throw new StoreNotFoundError();
        return updatedStore;

    }

    async findStoreByIdAndSellerId(storeId: string, sellerId: string) {
        const store = await this.storeRepository.getStoreById(storeId, sellerId,"SELLER")
        return store
    }
}