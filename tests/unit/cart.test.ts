import { beforeEach, describe, expect, it } from "vitest";
import { useCartStore } from "@/stores/cart";

describe("useCartStore", () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
  });

  it("adds items, increments quantity, and removes when quantity reaches 0", () => {
    const store = useCartStore.getState();
    const res1 = store.addItem({
      menuId: "m1",
      tenantId: "t1",
      tenantName: "Ayam Geprek",
      name: "Nasi Ayam Geprek",
      basePrice: 15000,
    });
    expect(res1.conflict).toBe(false);
    expect(useCartStore.getState().items).toHaveLength(1);

    useCartStore.getState().addItem({
      menuId: "m1",
      tenantId: "t1",
      tenantName: "Ayam Geprek",
      name: "Nasi Ayam Geprek",
      basePrice: 15000,
    });
    expect(useCartStore.getState().items[0]?.quantity).toBe(2);

    useCartStore.getState().updateNote("m1", "pedas sedang");
    expect(useCartStore.getState().items[0]?.note).toBe("pedas sedang");

    useCartStore.getState().updateQuantity("m1", -2);
    expect(useCartStore.getState().items).toHaveLength(0);
    expect(useCartStore.getState().tenantId).toBeNull();
  });

  it("detects cross-tenant conflict and replaces when forced", () => {
    useCartStore.getState().addItem({
      menuId: "m1",
      tenantId: "t1",
      tenantName: "Stan A",
      name: "Menu A",
      basePrice: 10000,
    });

    const conflictRes = useCartStore.getState().addItem({
      menuId: "m2",
      tenantId: "t2",
      tenantName: "Stan B",
      name: "Menu B",
      basePrice: 12000,
    });
    expect(conflictRes.conflict).toBe(true);
    expect(useCartStore.getState().tenantId).toBe("t1");

    const forcedRes = useCartStore.getState().addItem(
      {
        menuId: "m2",
        tenantId: "t2",
        tenantName: "Stan B",
        name: "Menu B",
        basePrice: 12000,
      },
      true,
    );
    expect(forcedRes.conflict).toBe(false);
    expect(useCartStore.getState().tenantId).toBe("t2");
    expect(useCartStore.getState().items).toHaveLength(1);
  });
});
