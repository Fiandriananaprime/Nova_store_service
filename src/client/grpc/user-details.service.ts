import { StoreRepository } from "../../repository/store.repository.js";

const repository = new StoreRepository();

export const sellerDetailsGrpcService = {
    VerifyStoreOwnership: async (
        call: { request: { userId: string; storeId: string } },
        callback: (error: Error | null, response?: { owned: boolean }) => void,
    ) => {
        try {
            const owned = await repository.isStoreOwnedBySeller(
                call.request.storeId,
                call.request.userId,
            );
            callback(null, { owned });
        } catch (error) {
            callback(error instanceof Error ? error : new Error("Unable to verify store ownership."));
        }
    },
    GetSellerDetails: async (
        call: { request: { userId: string } },
        callback: (error: Error | null, response?: { stores: Awaited<ReturnType<StoreRepository["getSellerDetailsForGrpc"]>> }) => void,
    ) => {
        try {
            const stores = await repository.getSellerDetailsForGrpc(call.request.userId);
            callback(null, { stores });
        } catch (error) {
            callback(error instanceof Error ? error : new Error("Unable to retrieve seller details."));
        }
    },
};
