import { describe, expect, it } from "vitest";
import { calculateItemPricing, calculateOrderTotals } from "@/lib/pricing";
import { formatRupiah, ORDER_STATUS_LABEL } from "@/lib/format";

describe("calculateItemPricing & calculateOrderTotals", () => {
  it("computes exact 5% markup with roundingUnit = 1 (Rp15.000 -> Rp750 -> Rp15.750)", () => {
    const res = calculateItemPricing(15000, 1, 5, 1);
    expect(res.unitBasePrice).toBe(15000);
    expect(res.unitMarkupAmount).toBe(750);
    expect(res.unitBuyerPrice).toBe(15750);
    expect(res.subtotalBase).toBe(15000);
    expect(res.subtotalMarkup).toBe(750);
    expect(res.subtotalBuyer).toBe(15750);
  });

  it("rounds markup up to nearest 100 when roundingUnit = 100", () => {
    const res = calculateItemPricing(15000, 2, 5, 100);
    // 5% of 15000 = 750 -> ceil to nearest 100 = 800
    expect(res.unitMarkupAmount).toBe(800);
    expect(res.unitBuyerPrice).toBe(15800);
    expect(res.subtotalBase).toBe(30000);
    expect(res.subtotalMarkup).toBe(1600);
    expect(res.subtotalBuyer).toBe(31600);
  });

  it("aggregates order totals separating seller base and system markup", () => {
    const totals = calculateOrderTotals(
      [
        { basePrice: 15000, quantity: 1 },
        { basePrice: 5000, quantity: 2 },
      ],
      5,
      1,
    );
    expect(totals.subtotalBaseAmount).toBe(25000);
    expect(totals.markupAmount).toBe(1250);
    expect(totals.totalAmount).toBe(26250);
  });
});

describe("formatRupiah & status mapping", () => {
  it("formats rupiah in Indonesian locale", () => {
    expect(formatRupiah(15750)).toBe("Rp15.750");
  });

  it("maps all 5 order statuses to Indonesian labels", () => {
    expect(ORDER_STATUS_LABEL.pending).toBe("Menunggu Konfirmasi");
    expect(ORDER_STATUS_LABEL.processing).toBe("Sedang Disiapkan");
    expect(ORDER_STATUS_LABEL.ready).toBe("Siap Diambil");
    expect(ORDER_STATUS_LABEL.completed).toBe("Selesai");
    expect(ORDER_STATUS_LABEL.cancelled).toBe("Dibatalkan");
  });
});
