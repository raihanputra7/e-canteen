export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace(/\s+/g, "");
}

export function formatDateTimeJakarta(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTimeJakarta(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export type OrderStatus =
  | "pending"
  | "processing"
  | "ready"
  | "completed"
  | "cancelled";

export type PaymentStatus =
  | "unpaid"
  | "awaiting_verification"
  | "paid"
  | "rejected";

export type DeliveryStatus =
  | "waiting_courier"
  | "picked_up"
  | "delivering"
  | "delivered";

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  waiting_courier: "Menunggu Kurir",
  picked_up: "Diambil Kurir",
  delivering: "Dalam Pengantaran",
  delivered: "Sudah Diterima",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Menunggu Konfirmasi",
  processing: "Sedang Disiapkan",
  ready: "Siap Diambil",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Belum Dibayar",
  awaiting_verification: "Menunggu Verifikasi",
  paid: "Lunas",
  rejected: "Ditolak",
};

export type PaymentMethod = "qris" | "cash" | "wallet";

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  wallet: "Saldo Kantin-Pay",
  qris: "QRIS Dinamis",
  cash: "Tunai di loket",
};
