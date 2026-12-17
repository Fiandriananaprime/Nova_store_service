
import { prisma } from "../database/prisma.js";
import type { BusinessHours, Store, StoreSettings, StoreSettingUpdate, StoreSummary } from "../types/store.js";
import { isStoreOpen } from "../utils/BusinessHours.js";
import type { role } from "../types/userRole.js";
import { getSellerBusinessDetails } from "../client/grpc/seller.client.js";
import  { Prisma } from "../generated/prisma/index.js";

export class StoreRepository {

    async findAdminStores(filters: { page: number; limit: number; search?: string }) {
      const search = filters.search?.trim();
      const where: Prisma.StoreWhereInput = search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { location: { contains: search, mode: "insensitive" } },
            ],
          }
        : {};
      const [stores, total] = await prisma.$transaction([
        prisma.store.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (filters.page - 1) * filters.limit,
          take: filters.limit,
          select: {
            id: true,
            userId: true,
            name: true,
            slug: true,
            verified: true,
            rating: true,
            reviewsCount: true,
            productsCount: true,
            location: true,
            createdAt: true,
          },
        }),
        prisma.store.count({ where }),
      ]);
      return {
        data: stores.map((store) => ({ ...store, rating: Number(store.rating) })),
        meta: {
          page: filters.page,
          limit: filters.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / filters.limit),
        },
      };
    }

    async findAdminStore(id: string) {
      const store = await prisma.store.findUnique({
        where: { id },
        include: { policy: true, shippingSettings: true },
      });
      return store ? { ...store, rating: Number(store.rating) } : null;
    }

    async findStoreFollowers(storeId: string, page: number, limit: number) {
      const [data, total] = await prisma.$transaction([
        prisma.storeFollower.findMany({
          where: { storeId },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * limit,
          take: limit,
          select: { userId: true, createdAt: true },
        }),
        prisma.storeFollower.count({ where: { storeId } }),
      ]);
      return {
        data,
        meta: { page, limit, total, totalPages: total === 0 ? 0 : Math.ceil(total / limit) },
      };
    }

    async findStoreFollower(storeId: string, userId: string) {
      return prisma.storeFollower.findUnique({
        where: { storeId_userId: { storeId, userId } },
        select: { userId: true, createdAt: true },
      });
    }

    async isStoreOwnedBySeller(storeId: string, userId: string): Promise<boolean> {
      const store = await prisma.store.findFirst({
        where: { id: storeId, userId },
        select: { id: true },
      });
      return store !== null;
    }

    async getSellerDetailsForGrpc(userId: string) {
      const stores = await prisma.store.findMany({
        where: { userId },
        select: {
          name: true,
          description: true,
          productsCount: true,
          rating: true,
          reviewsCount: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      });

      return stores.map((store) => ({
        storeName: store.name,
        storeDescription: store.description ?? "",
        productCount: store.productsCount,
        totalSales: 0,
        rating: Number(store.rating),
        totalReviews: store.reviewsCount,
        createdAt: store.createdAt.toISOString(),
      }));
    }

    async getFollowedStores(userId: string): Promise<Store[]> {
      const followedStores = await prisma.storeFollower.findMany({
        where: { userId },
        include: { store: true },
        orderBy: { createdAt: "desc" },
      });

      return followedStores.map(({ store }) => ({
        id: store.id,
        userId: store.userId,
        name: store.name,
        slug: store.slug,
        logoUrl: store.logoUrl,
        coverUrl: store.coverUrl,
        verified: store.verified,
        rating: Number(store.rating),
        reviewsCount: store.reviewsCount,
        productsCount: store.productsCount,
        location: store.location,
        joinedYear: String(store.createdAt.getFullYear()),
        followersCount: store.followersCount,
        description: store.description,
        isOpen: isStoreOpen(
          store.businessHours as BusinessHours,
          store.vacationMode,
        ),
        isFollowedByCurrentUser: true,
        contact: {
          phone: store.phone,
          email: store.email,
          website: store.website,
        },
      }));
    }

    async findStores(search: string, page: number, limit: number, location?: string) {
        const [stores, total] = await Promise.all([
          prisma.store.findMany({
            where: {
              ...(search && { name: { contains: search, mode: "insensitive" } }),
              ...(location && { location: { contains: location, mode: "insensitive" } }),
            },
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              verified: true,
              rating: true,
              reviewsCount: true,
              productsCount: true,
            },
            skip: (page - 1) * limit,
            take: limit,
          }),
          prisma.store.count({
            where: {
              ...(search && { name: { contains: search, mode: "insensitive" } }),
              ...(location && { location: { contains: location, mode: "insensitive" } }),
            },
          }),
        ]);

         const data: StoreSummary[] = stores.map(store => ({
            ...store,
            rating: Number(store.rating),
        }));

        return {
          data,
          meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        };
    }

    async getStoreById(
  id: string,
  userId: string | null,
  role: role
): Promise<Store | StoreSettings | null> {

  if (role === 'SELLER') {
    if (!userId) return null;

    const store = await prisma.store.findUnique({
      where: { id, userId },
      include: {
        policy: true,
      },
    });

    if (!store) return null;

    const businessDetails = await getSellerBusinessDetails(store.userId);

    return {
      id: store.id,
      name: store.name,
      slug: store.slug,
      description: store.description ?? "",
      logoUrl: store.logoUrl,
      coverUrl: store.coverUrl,
      location: store.location,
      phone: store.phone,
      email: store.email,
      ...(businessDetails.businessType === "individual" || businessDetails.businessType === "company"
        ? { businessType: businessDetails.businessType }
        : {}),
      ...(businessDetails.taxId ? { taxId: businessDetails.taxId } : {}),
      ...(businessDetails.registrationNumber
        ? { registrationNumber: businessDetails.registrationNumber }
        : {}),
      vacationMode: store.vacationMode,
      businessHours: store.businessHours as BusinessHours,
      socialLinks: store.socialLinks,
      policies: {
        returnPolicy: store.policy?.returnPolicy ?? '',
        refundPolicy: store.policy?.refundPolicy ?? '',
        cancellationPolicy: store.policy?.cancellationPolicy ?? '',
        privacyPolicy: store.policy?.privacyPolicy ?? '',
      },
    };
  }

  const store = await prisma.store.findUnique({
    where: { id },
  });

  if (!store) return null;

  const isOpen = isStoreOpen(
    store.businessHours as BusinessHours,
    store.vacationMode
  );

  let isFollowedByCurrentUser: boolean | null = null;

  if (userId) {
    const follow = await prisma.storeFollower.findUnique({
      where: {
        storeId_userId: {
          storeId: id,
          userId,
        },
      },
    });

    isFollowedByCurrentUser = !!follow;
  }

  return {
    id: store.id,
    userId: store.userId,
    name: store.name,
    slug: store.slug,
    logoUrl: store.logoUrl,
    coverUrl: store.coverUrl,
    verified: store.verified,
    rating: Number(store.rating),
    reviewsCount: store.reviewsCount,
    productsCount: store.productsCount,
    location: store.location,
    joinedYear: String(store.createdAt.getFullYear()),
    followersCount: store.followersCount,
    description: store.description ?? "",
    isOpen,
    isFollowedByCurrentUser,
    contact: {
      phone: store.phone,
      email: store.email,
      website: store.website,
    },
  };
}
    async getFeaturedStore() {
      const now = new Date();

      const data = await prisma.featuredStore.findMany({
          where: {
              startsAt: { lte: now },
              OR: [
                  { endsAt: null },
                  { endsAt: { gt: now } },
              ],
          },
          orderBy: { position: "asc" },
          take: 5,
          include: { store: true },
      });
      const featured: StoreSummary[] = data.map(({ store }) => ({
            id: store.id,
            name: store.name,
            slug: store.slug,
            logoUrl: store.logoUrl,
            verified: store.verified,
            rating: store.rating.toNumber(),
            reviewsCount: store.reviewsCount,
            productsCount: store.productsCount,
        }));

        return {
          data: featured,
        };
    }

    async followStore(storeId: string, userId: string) {
      await prisma.storeFollower.create({
        data: {
          storeId,
          userId,
        },
      });

      await prisma.store.update({
        where: { id: storeId },
        data: {
          followersCount: { increment: 1 },
        },
      });
    }

    async unfollowStore(storeId: string, userId: string) {
      await prisma.storeFollower.delete({
        where: {
          storeId_userId: {
            storeId,
            userId,
          },
        },
      });

      await prisma.store.update({
        where: { id: storeId },
        data: {
          followersCount: { decrement: 1 },
        },
      });
    }

    async findStoreIdByUserId(userId: string): Promise<string | null> {
      const store = await prisma.store.findFirst({
        where: { userId },
        select: { id: true },
        orderBy: { createdAt: "asc" },
      });
      return store?.id ?? null;
    }

    async getStoreBySellerId(sellerId: string): Promise<StoreSummary[]> {
      const stores = await prisma.store.findMany({ where: { userId: sellerId }});
      return stores.map(store => ({
        id: store.id,
        name: store.name,
        slug: store.slug,
        logoUrl: store.logoUrl,
        coverUrl: store.coverUrl,
        verified: store.verified,
        rating: Number(store.rating),
        reviewsCount: store.reviewsCount,
        productsCount: store.productsCount,
      }));
    }

    async updateByIdAndSellerId(storeId: string,sellerId: string,input: StoreSettingUpdate,): Promise<StoreSettings | null> {
      const store = await prisma.store.findFirst({where: { id: storeId, userId: sellerId }});
      if (!store) return null;

      const { socialLinks, ...rest } = input;

      const data: Prisma.StoreUpdateInput = {
        ...rest,
        ...(socialLinks !== undefined && {
          socialLinks:
            socialLinks === null
              ? Prisma.JsonNull
              : (socialLinks as Prisma.InputJsonValue),
        }),
      };

      const updatedStore = await prisma.store.update({
        where: { id: storeId },
        data,
        include: {
          policy: true,
        },
      });
      const { policy, ...storeData } = updatedStore;

      return {
        ...storeData,
        businessHours: updatedStore.businessHours as BusinessHours,
        policies: policy,
      };
    }
}