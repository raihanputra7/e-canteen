export const queryKeys = {
  tenants: {
    all: ["tenants"] as const,
    list: () => ["tenants", "list"] as const,
    detail: (tenantId: string) => ["tenants", "detail", tenantId] as const,
  },
  menus: {
    byTenant: (tenantId: string) => ["menus", "tenant", tenantId] as const,
  },
  orders: {
    buyerList: (buyerId: string) => ["orders", "buyer", buyerId] as const,
    tenantBoard: (tenantId: string) => ["orders", "tenant", tenantId] as const,
    detail: (orderId: string) => ["orders", "detail", orderId] as const,
  },
  ads: {
    active: () => ["ads", "active"] as const,
    byTenant: (tenantId: string) => ["ads", "tenant", tenantId] as const,
    adminAll: () => ["ads", "admin"] as const,
  },
  reviews: {
    byTenant: (tenantId: string) => ["reviews", "tenant", tenantId] as const,
    adminAll: (status?: string) => ["reviews", "admin", status ?? "all"] as const,
  },
  settings: {
    platform: () => ["platform_settings"] as const,
  },
};
