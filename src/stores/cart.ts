import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  menuId: string;
  tenantId: string;
  tenantName: string;
  name: string;
  basePrice: number;
  imageUrl?: string | null;
  quantity: number;
  note: string;
}

interface CartState {
  tenantId: string | null;
  tenantName: string | null;
  items: CartItem[];
  addItem: (
    item: Omit<CartItem, "quantity" | "note">,
    forceReplaceTenant?: boolean,
  ) => { conflict: boolean };
  updateQuantity: (menuId: string, delta: number) => void;
  updateNote: (menuId: string, note: string) => void;
  removeItem: (menuId: string) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      tenantId: null,
      tenantName: null,
      items: [],
      addItem: (item, forceReplaceTenant = false) => {
        const state = get();
        if (
          state.tenantId &&
          state.tenantId !== item.tenantId &&
          state.items.length > 0 &&
          !forceReplaceTenant
        ) {
          return { conflict: true };
        }

        const baseItems =
          state.tenantId && state.tenantId !== item.tenantId ? [] : state.items;
        const existing = baseItems.find((i) => i.menuId === item.menuId);

        const nextItems = existing
          ? baseItems.map((i) =>
              i.menuId === item.menuId
                ? { ...i, quantity: i.quantity + 1 }
                : i,
            )
          : [...baseItems, { ...item, quantity: 1, note: "" }];

        set({
          tenantId: item.tenantId,
          tenantName: item.tenantName,
          items: nextItems,
        });
        return { conflict: false };
      },
      updateQuantity: (menuId, delta) => {
        const nextItems = get()
          .items.map((i) =>
            i.menuId === menuId ? { ...i, quantity: i.quantity + delta } : i,
          )
          .filter((i) => i.quantity > 0);
        set({
          items: nextItems,
          tenantId: nextItems.length === 0 ? null : get().tenantId,
          tenantName: nextItems.length === 0 ? null : get().tenantName,
        });
      },
      updateNote: (menuId, note) => {
        set({
          items: get().items.map((i) =>
            i.menuId === menuId ? { ...i, note } : i,
          ),
        });
      },
      removeItem: (menuId) => {
        const nextItems = get().items.filter((i) => i.menuId !== menuId);
        set({
          items: nextItems,
          tenantId: nextItems.length === 0 ? null : get().tenantId,
          tenantName: nextItems.length === 0 ? null : get().tenantName,
        });
      },
      clearCart: () => set({ tenantId: null, tenantName: null, items: [] }),
    }),
    {
      name: "ecanteen-cart-v1",
      version: 1,
    },
  ),
);
