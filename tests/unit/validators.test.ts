import { describe, expect, it } from "vitest";
import {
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
});
