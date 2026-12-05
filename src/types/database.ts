export type UserRole = "buyer" | "tenant" | "admin";

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  nim_nip: string | null;
  phone_number: string | null;
  is_profile_complete: boolean;
  is_suspended: boolean;
  tenant_approval_status: "pending" | "approved" | "rejected";
  requested_tenant_name: string | null;
  rejection_reason: string | null;
  wallet_balance: number;
  created_at: string;
}

export interface PlatformSettings {
  id: number;
  markup_percent: number;
  rounding_unit: number;
  kantin_pay_name: string;
  kantin_pay_qris_url: string | null;
  static_qris_payload: string | null;
  platform_wallet_balance: number;
  updated_at: string;
}

export interface Booth {
  id: string;
  code: string;
  floor: number;
  tenant_id: string | null;
}

export interface Tenant {
  id: string;
  owner_id: string;
  booth_id: string | null;
  name: string;
  description: string | null;
  is_open: boolean;
  auto_close_outside_hours: boolean;
  logo_url: string | null;
  wallet_balance: number;
  created_at: string;
  booths?: { code: string; floor: number } | null;
}

export interface Menu {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  category: "food" | "beverage" | "snack";
  price: number;
  image_url: string | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  order_code: string;
  buyer_id: string;
  tenant_id: string;
  order_type: "dine_in" | "takeaway" | "delivery";
  table_number: string | null;
  delivery_location: string | null;
  delivery_fee: number;
  courier_id: string | null;
  delivery_status: "waiting_courier" | "picked_up" | "delivering" | "delivered" | null;
  delivery_proof_path: string | null;
  subtotal_base_amount: number;
  markup_percent: number;
  markup_amount: number;
  total_amount: number;
  order_status: "pending" | "processing" | "ready" | "completed" | "cancelled";
  payment_method: "qris" | "cash" | "wallet";
  payment_status: "unpaid" | "awaiting_verification" | "paid" | "rejected";
  payment_proof_path: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type CourierStatus = "pending" | "approved" | "rejected";

export interface Courier {
  id: string;
  user_id: string;
  nim: string;
  kelas: string;
  prodi: string;
  ktm_path: string;
  status: CourierStatus;
  rejection_reason: string | null;
  is_available: boolean;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CourierRating {
  courier_id: string;
  average_rating: number;
  review_count: number;
  completed_deliveries: number;
}

export interface CourierReview {
  id: string;
  order_id: string;
  buyer_id: string;
  courier_id: string;
  rating: number;
  tags: string[];
  comment: string | null;
  created_at: string;
}

export interface WalletTransaction {
  id: string;
  user_id: string | null;
  tenant_id: string | null;
  kind:
    | "topup"
    | "order_payment"
    | "order_refund"
    | "tenant_earning"
    | "courier_earning"
    | "withdrawal"
    | "platform_earning"
    | "cash_commission"
    | "ad_payment"
    | "ad_refund";
  direction: "credit" | "debit";
  amount: number;
  description: string;
  reference_id: string | null;
  created_at: string;
}

export interface WalletTopup {
  id: string;
  user_id: string;
  amount: number;
  proof_path: string | null;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  created_at: string;
}

export interface TenantWithdrawal {
  id: string;
  tenant_id: string;
  owner_id: string;
  amount: number;
  destination_info: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  created_at: string;
}

export interface UserWithdrawal {
  id: string;
  user_id: string;
  amount: number;
  destination_info: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_id: string;
  menu_name: string;
  quantity: number;
  unit_price: number;
  unit_markup_amount: number;
  unit_buyer_price: number;
  subtotal: number;
  subtotal_buyer: number;
  item_note: string | null;
}

export interface TenantAd {
  id: string;
  tenant_id: string;
  title: string;
  placement: "top_banner" | "featured_booth";
  fee_amount: number;
  starts_at: string;
  ends_at: string;
  status: "pending" | "active" | "paused" | "rejected" | "expired";
  impressions_count: number;
  clicks_count: number;
  created_at: string;
}

export interface Review {
  id: string;
  order_id: string;
  buyer_id: string;
  tenant_id: string;
  rating: number;
  tags: string[];
  comment: string | null;
  is_anonymous: boolean;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}
