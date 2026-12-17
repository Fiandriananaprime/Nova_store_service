import { describe, expect, it, vi } from "vitest";
import { SellerProvisioningService } from "../src/service/seller-provisioning.service.js";

describe("seller store provisioning", () => {
    it("requires the contact fields required by the existing store model", async () => {
        const repository = { provision: vi.fn() };
        const service = new SellerProvisioningService(repository as any, vi.fn());

        await expect(service.provision({
            userId: "a7d3463e-c7f3-4f37-88e4-5c0cd65fc2f1",
            name: "Example",
            location: "Antananarivo",
            businessType: "individual",
            email: "",
            phone: "",
        })).rejects.toMatchObject({ code: "STORE_CONTACT_REQUIRED" });
        expect(repository.provision).not.toHaveBeenCalled();
    });

    it("delegates approved seller stores to the idempotent repository", async () => {
        const store = { id: "store-id", name: "Example", slug: "example" };
        const repository = { provision: vi.fn().mockResolvedValue(store) };
        const service = new SellerProvisioningService(
            repository as any,
            vi.fn().mockResolvedValue({
                businessType: "individual",
                taxId: "",
                registrationNumber: "",
            }),
        );
        const input = {
            userId: "a7d3463e-c7f3-4f37-88e4-5c0cd65fc2f1",
            name: "Example",
            location: "Antananarivo",
            businessType: "individual" as const,
            email: "seller@example.test",
            phone: "+261340000000",
        };

        await expect(service.provision(input)).resolves.toEqual(store);
        expect(repository.provision).toHaveBeenCalledWith(input);
    });

    it("rejects provisioning when the approved application business type does not match", async () => {
        const repository = { provision: vi.fn() };
        const service = new SellerProvisioningService(
            repository as any,
            vi.fn().mockResolvedValue({
                businessType: "company",
                taxId: "",
                registrationNumber: "",
            }),
        );

        await expect(service.provision({
            userId: "a7d3463e-c7f3-4f37-88e4-5c0cd65fc2f1",
            name: "Example",
            location: "Antananarivo",
            businessType: "individual",
            email: "seller@example.test",
            phone: "+261340000000",
        })).rejects.toMatchObject({ code: "SELLER_APPLICATION_MISMATCH" });
        expect(repository.provision).not.toHaveBeenCalled();
    });
});
