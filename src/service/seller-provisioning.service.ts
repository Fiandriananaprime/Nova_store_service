import { AppError } from "../errorHandler/AppError.js";
import type { SellerProvisioningRepository } from "../repository/seller-provisioning.repository.js";
import type { SellerStoreProvisioning } from "../types/seller-provisioning.js";
import { getSellerBusinessDetails } from "../client/grpc/seller.client.js";

export class SellerProvisioningService {
    constructor(
        private readonly repository: SellerProvisioningRepository,
        private readonly getApprovedSellerDetails = getSellerBusinessDetails,
    ) {}

    async provision(data: SellerStoreProvisioning) {
        if (!data.email || !data.phone) {
            throw new AppError("STORE_CONTACT_REQUIRED", 422, "A store email and phone number are required");
        }
        const approvedSeller = await this.getApprovedSellerDetails(data.userId);
        if (approvedSeller.businessType !== data.businessType) {
            throw new AppError("SELLER_APPLICATION_MISMATCH", 409, "Store details do not match the approved seller application");
        }
        return this.repository.provision(data);
    }
}
