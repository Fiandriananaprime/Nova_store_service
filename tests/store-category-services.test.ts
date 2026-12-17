import { describe, expect, it, vi } from "vitest";
import { StoreService } from "../src/service/store.service.js";
import { CategoryService } from "../src/service/category.service.js";
import { SellerService } from "../src/service/seller.service.js";
import { SellerProvisioningService } from "../src/service/seller-provisioning.service.js";
import { isStoreOpen } from "../src/utils/BusinessHours.js";
import { StoreNotFoundError } from "../src/errorHandler/StoreError.js";
import { CategoryNotFoundError } from "../src/errorHandler/CategoryError.js";
import { InvalidCredentials } from "../src/errorHandler/InvalidCredentials.js";

const { getSellerBusinessDetailsMock } = vi.hoisted(() => ({
  getSellerBusinessDetailsMock: vi.fn(),
}));

vi.mock("../src/client/grpc/seller.client.js", () => ({
  getSellerBusinessDetails: getSellerBusinessDetailsMock,
}));

function makeStoreService(overrides: Record<string, unknown> = {}) {
  const repository = {
    findStores: vi.fn(async () => ({ data: [], meta: {} })),
    findAdminStores: vi.fn(async () => ({ data: [], meta: {} })),
    findAdminStore: vi.fn(async () => ({ id: "store-1", rating: 4.5 })),
    findStoreFollowers: vi.fn(async () => ({ data: [], meta: {} })),
    findStoreFollower: vi.fn(async () => ({ userId: "user-1" })),
    isStoreOwnedBySeller: vi.fn(async () => true),
    getStoreById: vi.fn(async () => ({
      id: "store-1",
      name: "Shop",
      userId: "seller-1",
    })),
    getFollowedStores: vi.fn(async () => []),
    getFeaturedStore: vi.fn(async () => []),
    followStore: vi.fn(async () => undefined),
    unfollowStore: vi.fn(async () => undefined),
    getStoreBySellerId: vi.fn(async () => []),
    findStoreIdByUserId: vi.fn(async () => "store-1"),
    updateByIdAndSellerId: vi.fn(async () => ({ id: "store-1" })),
    ...overrides,
  };
  return { service: new StoreService(repository as any), repository };
}

describe("StoreService", () => {
  it("lists public stores with pagination and search filters", async () => {
    const { service, repository } = makeStoreService();
    await service.findAllStores(2, 15, "phone", "Antananarivo");
    expect(repository.findStores).toHaveBeenCalledWith("phone", 2, 15, "Antananarivo");
  });

  it("validates admin store and follower pagination", async () => {
    const { service } = makeStoreService();
    await expect(service.listAdminStores(0, 20)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      statusCode: 400,
    });
    await expect(service.listAdminStores(1, 101)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await expect(service.listStoreFollowers("store-1", 1, 100)).resolves.toMatchObject({
      data: [],
    });
    await expect(service.listStoreFollowers("store-1", 1, 0)).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("reports missing admin stores and followers", async () => {
    const missingStore = makeStoreService({ findAdminStore: vi.fn(async () => null) });
    await expect(missingStore.service.getAdminStore("missing")).rejects.toBeInstanceOf(
      StoreNotFoundError,
    );

    const missingFollower = makeStoreService({ findStoreFollower: vi.fn(async () => null) });
    await expect(
      missingFollower.service.getStoreFollower("store-1", "missing"),
    ).rejects.toMatchObject({ code: "FOLLOWER_NOT_FOUND", statusCode: 404 });
  });

  it("merges seller business details when a seller reads a store", async () => {
    getSellerBusinessDetailsMock.mockResolvedValue({
      taxId: "TAX-1",
      registrationNumber: "REG-1",
      businessType: "company",
    });
    const { service } = makeStoreService();

    const store = await service.findStoreById("store-1", "seller-1", "SELLER");

    expect(getSellerBusinessDetailsMock).toHaveBeenCalledWith("seller-1");
    expect(store).toMatchObject({
      id: "store-1",
      taxId: "TAX-1",
      registrationNumber: "REG-1",
      businessType: "company",
    });
  });

  it("rejects unauthenticated sellers and unknown stores", async () => {
    const { service } = makeStoreService();
    await expect(service.findStoreById("store-1", null, "SELLER")).rejects.toBeInstanceOf(
      InvalidCredentials,
    );

    const missing = makeStoreService({ getStoreById: vi.fn(async () => null) });
    await expect(missing.service.findStoreById("missing", "user-1", "BUYER")).rejects.toBeInstanceOf(
      StoreNotFoundError,
    );
  });

  it("allows following and unfollowing existing stores only", async () => {
    const { service, repository } = makeStoreService();
    await expect(service.followStore("store-1", "user-1")).resolves.toBeUndefined();
    expect(repository.followStore).toHaveBeenCalledWith("store-1", "user-1");
    await expect(service.unfollowStore("store-1", "user-1")).resolves.toBeUndefined();
    expect(repository.unfollowStore).toHaveBeenCalledWith("store-1", "user-1");

    const missing = makeStoreService({ getStoreById: vi.fn(async () => null) });
    await expect(missing.service.followStore("missing", "user-1")).rejects.toBeInstanceOf(
      StoreNotFoundError,
    );
    await expect(missing.service.unfollowStore("missing", "user-1")).rejects.toBeInstanceOf(
      StoreNotFoundError,
    );
  });

  it("reports not-found when updating a store the seller does not own", async () => {
    const { service } = makeStoreService({ updateByIdAndSellerId: vi.fn(async () => null) });
    await expect(
      service.updateByIdAndSellerId("store-1", "seller-1", { name: "New" } as any),
    ).rejects.toBeInstanceOf(StoreNotFoundError);
  });

  it("exposes ownership and seller-store lookups", async () => {
    const { service, repository } = makeStoreService();
    await expect(service.isStoreOwnedBySeller("store-1", "seller-1")).resolves.toBe(true);
    await expect(service.getStoreBySellerId("seller-1")).resolves.toEqual([]);
    expect(repository.isStoreOwnedBySeller).toHaveBeenCalledWith("store-1", "seller-1");
    await expect(service.getStoreIdBySellerId("seller-1")).resolves.toBe("store-1");
    const missing = makeStoreService({ findStoreIdByUserId: vi.fn(async () => null) });
    await expect(missing.service.getStoreIdBySellerId("seller-1")).rejects.toBeInstanceOf(StoreNotFoundError);
  });
});

function makeCategoryService(overrides: Record<string, unknown> = {}) {
  const repository = {
    findAllCategories: vi.fn(async () => []),
    getCategoryById: vi.fn(async () => ({ id: "cat-1", name: "Phones", specs: [] })),
    getRelatedCategoryIds: vi.fn(async () => ["cat-1", "cat-2"]),
    findAllAdminCategories: vi.fn(async () => []),
    createCategory: vi.fn(async (_input: any) => ({ id: "new-cat" })),
    findCategoryParent: vi.fn(async () => ({ id: "cat-1", parentId: null, isActive: true })),
    updateCategory: vi.fn(async (_id: string, data: unknown) => data),
    deactivateCategory: vi.fn(async () => ({ id: "cat-1", isActive: false })),
    ...overrides,
  };
  return { service: new CategoryService(repository as any), repository };
}

describe("CategoryService", () => {
  it("builds a tree with roots and nested children", async () => {
    const { service } = makeCategoryService({
      findAllCategories: vi.fn(async () => [
        { id: "root", name: "Electronics", parentId: null },
        { id: "child", name: "Phones", parentId: "root" },
        { id: "grandchild", name: "Smartphones", parentId: "child" },
      ]),
    });

    const tree = await service.findAllCategories();

    expect(tree).toEqual([
      {
        id: "root",
        name: "Electronics",
        children: [
          {
            id: "child",
            name: "Phones",
            children: [{ id: "grandchild", name: "Smartphones", children: [] }],
          },
        ],
      },
    ]);
  });

  it("returns category details and throws for unknown categories", async () => {
    const { service } = makeCategoryService();
    await expect(service.getCategoryById("cat-1")).resolves.toMatchObject({ id: "cat-1" });
    await expect(service.getRelatedCategoryIds("cat-1")).resolves.toEqual(["cat-1", "cat-2"]);

    const missing = makeCategoryService({ getCategoryById: vi.fn(async () => null) });
    await expect(missing.service.getCategoryById("missing")).rejects.toBeInstanceOf(
      CategoryNotFoundError,
    );
  });

  it("creates trimmed categories and requires an active parent", async () => {
    const { service, repository } = makeCategoryService();
    await expect(
      service.createCategory({ name: "  Phones  ", parentId: "cat-1" }),
    ).resolves.toEqual({ id: "new-cat" });
    expect(repository.createCategory).toHaveBeenCalledWith({
      name: "Phones",
      parentId: "cat-1",
    });

    await expect(service.createCategory({ name: "   " })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      statusCode: 400,
    });

    const inactiveParent = makeCategoryService({
      findCategoryParent: vi.fn(async () => ({ id: "parent", parentId: null, isActive: false })),
    });
    await expect(
      inactiveParent.service.createCategory({ name: "Phones", parentId: "parent" }),
    ).rejects.toMatchObject({ code: "INVALID_CATEGORY_PARENT", statusCode: 400 });
  });

  it("rejects self-parenting, cycles, and missing parents on update", async () => {
    const { service } = makeCategoryService();
    await expect(service.updateCategory("cat-1", { parentId: "cat-1" })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });

    const cycle = makeCategoryService({
      findCategoryParent: vi.fn(async (id: string) => {
        if (id === "cat-1") return { id: "cat-1", parentId: null, isActive: true };
        if (id === "cat-2") return { id: "cat-2", parentId: "cat-1", isActive: true };
        return null;
      }),
    });
    await expect(cycle.service.updateCategory("cat-1", { parentId: "cat-2" })).rejects.toMatchObject({
      code: "INVALID_CATEGORY_PARENT",
      message: expect.stringContaining("cycle"),
    });

    const missing = makeCategoryService({ findCategoryParent: vi.fn(async () => null) });
    await expect(missing.service.updateCategory("missing", { name: "X" })).rejects.toBeInstanceOf(
      CategoryNotFoundError,
    );
  });

  it("deactivates existing categories and rejects unknown ones", async () => {
    const { service, repository } = makeCategoryService();
    await expect(service.deactivateCategory("cat-1")).resolves.toEqual({
      id: "cat-1",
      isActive: false,
    });
    expect(repository.deactivateCategory).toHaveBeenCalledWith("cat-1");

    const missing = makeCategoryService({ findCategoryParent: vi.fn(async () => null) });
    await expect(missing.service.deactivateCategory("missing")).rejects.toBeInstanceOf(
      CategoryNotFoundError,
    );
  });
});

describe("SellerService and seller provisioning", () => {
  it("returns and updates shipping settings and policies", async () => {
    const repository = {
      getShippingSetting: vi.fn(async () => ({ zone1: 10 })),
      updateShippingSetting: vi.fn(async (_store: string, _seller: string, data: unknown) => data),
      getStorePolicies: vi.fn(async () => ({ returns: "30 days" })),
      updateStorePolicies: vi.fn(async (_store: string, _seller: string, data: unknown) => data),
    };
    const service = new SellerService(repository as any);

    await expect(service.getShippingSettingsBySellerId("store-1", "seller-1")).resolves.toEqual({
      zone1: 10,
    });
    await expect(
      service.updateShippingSettingsBySellerId("store-1", "seller-1", { zone1: 20 } as any),
    ).resolves.toEqual({ zone1: 20 });
    await expect(service.getStorePolicies("store-1", "seller-1")).resolves.toEqual({
      returns: "30 days",
    });
    await expect(
      service.updateStorePolicies("store-1", "seller-1", { returns: "14 days" }),
    ).resolves.toEqual({ returns: "14 days" });
  });

  it("throws StoreNotFound when seller settings or policies are missing", async () => {
    const repository = {
      getShippingSetting: vi.fn(async () => null),
      updateShippingSetting: vi.fn(async () => null),
      getStorePolicies: vi.fn(async () => null),
      updateStorePolicies: vi.fn(async () => null),
    };
    const service = new SellerService(repository as any);
    await expect(service.getShippingSettingsBySellerId("s", "u")).rejects.toBeInstanceOf(
      StoreNotFoundError,
    );
    await expect(service.updateShippingSettingsBySellerId("s", "u", {} as any)).rejects.toBeInstanceOf(
      StoreNotFoundError,
    );
    await expect(service.getStorePolicies("s", "u")).rejects.toBeInstanceOf(StoreNotFoundError);
    await expect(service.updateStorePolicies("s", "u", {})).rejects.toBeInstanceOf(
      StoreNotFoundError,
    );
  });

  it("rejects provisioning with missing contact data or mismatched seller details", async () => {
    const repository = { provision: vi.fn(async () => ({ id: "store-1" })) };
    const lookup = vi.fn(async () => ({ businessType: "company" }));
    const service = new SellerProvisioningService(repository as any, lookup as any);

    await expect(
      service.provision({ userId: "u", name: "Shop", location: "City", businessType: "company", email: "", phone: "+261" } as any),
    ).rejects.toMatchObject({ code: "STORE_CONTACT_REQUIRED", statusCode: 422 });

    await expect(
      service.provision({
        userId: "u",
        name: "Shop",
        location: "City",
        businessType: "individual",
        email: "seller@example.com",
        phone: "+261340000001",
      }),
    ).rejects.toMatchObject({ code: "SELLER_APPLICATION_MISMATCH", statusCode: 409 });
    expect(repository.provision).not.toHaveBeenCalled();
  });
});

describe("BusinessHours", () => {
  const baseDay = { open: "08:00", close: "18:00", closed: false };
  const hours = {
    sunday: { open: "00:00", close: "00:00", closed: true },
    monday: baseDay,
    tuesday: baseDay,
    wednesday: baseDay,
    thursday: baseDay,
    friday: baseDay,
    saturday: { open: "10:00", close: "14:00", closed: false },
  } as any;

  it("evaluates regular opening hours and closed days", () => {
    expect(isStoreOpen(hours, false, new Date(2026, 0, 5, 9, 0))).toBe(true); // Monday 09:00
    expect(isStoreOpen(hours, false, new Date(2026, 0, 5, 18, 0))).toBe(false);
    expect(isStoreOpen(hours, false, new Date(2026, 0, 4, 12, 0))).toBe(false); // Sunday closed
  });

  it("returns false while on vacation", () => {
    expect(isStoreOpen(hours, true, new Date(2026, 0, 5, 9, 0))).toBe(false);
  });

  it("supports overnight opening hours from the previous day", () => {
    const overnight = {
      ...hours,
      friday: { open: "22:00", close: "02:00", closed: false },
    };
    expect(isStoreOpen(overnight, false, new Date(2026, 0, 9, 23, 0))).toBe(true); // Friday 23:00
    expect(isStoreOpen(overnight, false, new Date(2026, 0, 10, 1, 0))).toBe(true); // Saturday 01:00
    expect(isStoreOpen(overnight, false, new Date(2026, 0, 10, 3, 0))).toBe(false);
  });

  it("returns false for malformed times and missing day data", () => {
    const malformed = {
      ...hours,
      monday: { open: "bad", close: "18:00", closed: false },
    };
    expect(isStoreOpen(malformed, false, new Date(2026, 0, 5, 9, 0))).toBe(false);
    expect(isStoreOpen({} as any, false, new Date(2026, 0, 5, 9, 0))).toBe(false);
  });
});
