import { describe, expect, it } from "vitest";
import {
  courierApplicationSchema,
  courierReviewSchema,
  platformSettingsSchema,
  profileSchema,
  registerSchema,
  reviewSchema,
} from "@/lib/validators/schemas";

describe("Zod validators", () => {
  it("validates matching passwords on registerSchema", () => {
    const fail = registerSchema.safeParse({
      email: "user@unpam.ac.id",
      password: "password123",
      confirmPassword: "different",
    });
    expect(fail.success).toBe(false);

    const ok = registerSchema.safeParse({
      email: "user@unpam.ac.id",
      password: "password123",
      confirmPassword: "password123",
    });
    expect(ok.success).toBe(true);
  });

  it("validates tenant registration fields and rejects admin role", () => {
    const missingTenantFields = registerSchema.safeParse({
      role: "tenant",
      email: "penjual@unpam.ac.id",
      password: "password123",
      confirmPassword: "password123",
      tenantName: "",
      phoneNumber: "123",
    });
    expect(missingTenantFields.success).toBe(false);

    const validTenant = registerSchema.safeParse({
      role: "tenant",
      email: "penjual@unpam.ac.id",
      password: "password123",
      confirmPassword: "password123",
      fullName: "Budi Santoso",
      tenantName: "Warung Bu Budi",
      phoneNumber: "081234567890",
    });
    expect(validTenant.success).toBe(true);

    const adminAttempt = registerSchema.safeParse({
      role: "admin",
      email: "hacker@unpam.ac.id",
      password: "password123",
      confirmPassword: "password123",
    });
    expect(adminAttempt.success).toBe(false);
  });

  it("validates Indonesian WhatsApp phone numbers on profileSchema", () => {
    expect(
      profileSchema.safeParse({
        fullName: "Ahmad Rizky",
        nimNip: "241011400215",
        phoneNumber: "081234567890",
      }).success,
    ).toBe(true);

    expect(
      profileSchema.safeParse({
        fullName: "Ahmad Rizky",
        nimNip: "241011400215",
        phoneNumber: "12345",
      }).success,
    ).toBe(false);
  });

  it("enforces minimum 5% markup on platformSettingsSchema", () => {
    expect(
      platformSettingsSchema.safeParse({
        markupPercent: 3,
        roundingUnit: 100,
        kantinPayName: "Kantin-Pay",
      }).success,
    ).toBe(false);

    expect(
      platformSettingsSchema.safeParse({
        markupPercent: 5,
        roundingUnit: 100,
        kantinPayName: "Kantin-Pay",
      }).success,
    ).toBe(true);
  });

  it("enforces max 200 chars on review comment", () => {
    expect(
      reviewSchema.safeParse({
        orderId: "11111111-1111-1111-1111-111111111111",
        tenantId: "22222222-2222-2222-2222-222222222222",
        rating: 5,
        comment: "a".repeat(201),
      }).success,
    ).toBe(false);
  });

  it("validates courierApplicationSchema and courierReviewSchema", () => {
    expect(
      courierApplicationSchema.safeParse({
        nim: "241011400215",
        kelas: "05TPLP001",
        prodi: "Teknik Informatika",
      }).success,
    ).toBe(true);

    expect(
      courierApplicationSchema.safeParse({
        nim: "123",
        kelas: "",
        prodi: "TI",
      }).success,
    ).toBe(false);

    expect(
      courierReviewSchema.safeParse({
        orderId: "11111111-1111-1111-1111-111111111111",
        courierId: "33333333-3333-3333-3333-333333333333",
        rating: 5,
        tags: ["Cepat sampai"],
      }).success,
    ).toBe(true);

    expect(
      courierReviewSchema.safeParse({
        orderId: "11111111-1111-1111-1111-111111111111",
        courierId: "33333333-3333-3333-3333-333333333333",
        rating: 6,
      }).success,
    ).toBe(false);
  });
});
