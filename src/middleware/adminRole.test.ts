import { describe, expect, it } from "vitest";
import { isAdministratorRole } from "./adminRole.js";

describe("store administration role guard", () => {
    it("allows only administrator roles", () => {
        expect(isAdministratorRole("admin")).toBe(true);
        expect(isAdministratorRole("super_admin")).toBe(true);
        expect(isAdministratorRole("seller")).toBe(false);
    });
});
