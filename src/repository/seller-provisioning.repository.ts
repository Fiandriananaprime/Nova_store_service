import { prisma } from "../database/prisma.js";
import type { SellerStoreProvisioning } from "../types/seller-provisioning.js";

function createSlug(name: string, userId: string): string {
    const nameSlug = name
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 135) || "seller-store";
    const ownerSuffix = userId.replace(/-/g, "").slice(-10);
    return `${nameSlug}-${ownerSuffix}`;
}

export class SellerProvisioningRepository {
    async provision(data: SellerStoreProvisioning) {
        const slug = createSlug(data.name, data.userId);
        return prisma.store.upsert({
            where: { userId: data.userId },
            create: {
                userId: data.userId,
                name: data.name,
                slug,
                location: data.location,
                businessType: data.businessType,
                email: data.email,
                phone: data.phone,
                verified: true,
            },
            update: {
                name: data.name,
                location: data.location,
                businessType: data.businessType,
                email: data.email,
                phone: data.phone,
                verified: true,
            },
            select: { id: true, name: true, slug: true },
        });
    }
}
