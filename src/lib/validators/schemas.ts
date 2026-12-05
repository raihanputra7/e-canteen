import { z } from "zod";

export const registerSchema = z
  .object({
    role: z.enum(["buyer", "tenant"]).default("buyer"),
    email: z.string().email("Format email tidak valid"),
    password: z.string().min(8, "Kata sandi minimal 8 karakter"),
    confirmPassword: z.string().min(8, "Konfirmasi kata sandi minimal 8 karakter"),
    fullName: z.string().trim().optional(),
    tenantName: z.string().trim().optional(),
    phoneNumber: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Konfirmasi kata sandi tidak cocok",
        path: ["confirmPassword"],
      });
    }
    if (data.role === "tenant") {
      if (!data.tenantName || data.tenantName.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Nama stan minimal 3 karakter",
          path: ["tenantName"],
        });
      }
      if (!data.phoneNumber || !/^08\d{8,12}$/.test(data.phoneNumber.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Nomor HP/WhatsApp harus diawali 08 (10-14 digit)",
          path: ["phoneNumber"],
        });
      }
    }
  });

export const loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(1, "Kata sandi wajib diisi"),
  rememberMe: z.boolean().default(true),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter"),
  nimNip: z.string().trim().min(5, "NIM / NIP wajib diisi"),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^08\d{8,12}$/, "Nomor WhatsApp harus diawali 08 (10-14 digit)"),
});

export const checkoutSchema = z.object({
  tenantId: z.string().uuid(),
  orderType: z.enum(["dine_in", "takeaway", "delivery"]),
  tableNumber: z.string().trim().max(20).optional(),
  deliveryLocation: z.string().trim().max(120).optional(),
  paymentMethod: z.enum(["qris", "cash", "wallet"]),
  notes: z.string().trim().max(250).optional(),
  items: z
    .array(
      z.object({
        menu_id: z.string().uuid(),
        quantity: z.number().int().positive(),
        note: z.string().max(120).optional(),
      }),
    )
    .min(1, "Keranjang tidak boleh kosong"),
});

export const courierApplicationSchema = z.object({
  nim: z.string().trim().min(5, "NIM minimal 5 karakter").max(30, "NIM terlalu panjang"),
  kelas: z.string().trim().min(2, "Kelas wajib diisi").max(30, "Kelas terlalu panjang"),
  prodi: z.string().trim().min(3, "Program studi wajib diisi").max(60, "Prodi terlalu panjang"),
});

export const courierReviewSchema = z.object({
  orderId: z.string().uuid(),
  courierId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  tags: z.array(z.string()).default([]),
  comment: z.string().max(200, "Komentar maksimal 200 karakter").optional(),
});

export const menuSchema = z.object({
  name: z.string().trim().min(2, "Nama menu minimal 2 karakter"),
  category: z.enum(["food", "beverage", "snack"]),
  price: z.coerce.number().min(1, "Harga dasar minimal Rp1"),
  description: z.string().trim().max(300).optional(),
  isAvailable: z.boolean().default(true),
});

export const reviewSchema = z.object({
  orderId: z.string().uuid(),
  tenantId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  tags: z.array(z.string()).default([]),
  comment: z.string().max(200, "Komentar maksimal 200 karakter").optional(),
  isAnonymous: z.boolean().default(false),
});

export const tenantOnboardingSchema = z.object({
  ownerName: z.string().trim().min(3, "Nama pemilik minimal 3 karakter"),
  ownerEmail: z.string().email("Format email tidak valid"),
  initialPassword: z.string().min(8, "Kata sandi awal minimal 8 karakter"),
  tenantName: z.string().trim().min(3, "Nama tenant minimal 3 karakter"),
  boothId: z.string().uuid("Pilih nomor stan"),
  description: z.string().trim().max(300).optional(),
});

export const platformSettingsSchema = z.object({
  markupPercent: z.coerce
    .number()
    .min(5, "Markup minimal 5%")
    .max(100, "Markup maksimal 100%"),
  roundingUnit: z.coerce
    .number()
    .refine((v) => [1, 10, 50, 100, 500, 1000].includes(v), {
      message: "Kelipatan pembulatan tidak valid",
    }),
  kantinPayName: z.string().trim().min(3),
});

export const tenantAdSchema = z.object({
  title: z.string().trim().min(5, "Judul iklan minimal 5 karakter").max(80),
  placement: z.enum(["top_banner", "featured_booth"]),
  feeAmount: z.coerce.number().min(0),
  startsAt: z.string().min(1, "Tanggal mulai wajib diisi"),
  endsAt: z.string().min(1, "Tanggal selesai wajib diisi"),
});
