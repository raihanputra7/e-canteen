"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AdminShell } from "@/components/admin/admin-shell";

interface ReviewModRow {
  id: string;
  rating: number;
  comment: string | null;
  is_anonymous: boolean;
  status: "pending" | "approved" | "rejected";
  tenants?: { name: string } | { name: string }[] | null;
  profiles?: { full_name: string } | { full_name: string }[] | null;
}

export default function AdminModerasiPage() {
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">(
    "pending",
  );
  const [reviews, setReviews] = useState<ReviewModRow[]>([]);

  const loadReviews = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("reviews")
      .select(
        "id, rating, comment, is_anonymous, status, tenants(name), profiles!reviews_buyer_id_fkey(full_name)",
      )
      .eq("status", tab)
      .order("created_at", { ascending: false });
    setReviews((data as ReviewModRow[]) ?? []);
  }, [tab]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const moderate = async (id: string, nextStatus: "approved" | "rejected") => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    await supabase
      .from("reviews")
      .update({
        status: nextStatus,
        moderated_by: user?.id ?? null,
        moderated_at: new Date().toISOString(),
      })
      .eq("id", id);
    loadReviews();
  };

  return (
    <AdminShell>
      <h1 className="mb-4 text-xl font-extrabold text-[#0F172A]">
        Moderasi Ulasan
      </h1>

      <div className="mb-4 flex gap-2">
        {[
          { key: "pending", label: "Menunggu" },
          { key: "approved", label: "Disetujui" },
          { key: "rejected", label: "Ditolak" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() =>
              setTab(t.key as "pending" | "approved" | "rejected")
            }
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              tab === t.key
                ? "bg-[#002F63] text-white"
                : "border border-slate-300 bg-white text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {reviews.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-[#64748B]">
            Tidak ada ulasan pada kategori ini.
          </p>
        ) : (
          reviews.map((r) => {
            const tName = Array.isArray(r.tenants)
              ? r.tenants[0]?.name
              : r.tenants?.name;
            const bName = r.is_anonymous
              ? "Anonim"
              : (Array.isArray(r.profiles)
                  ? r.profiles[0]?.full_name
                  : r.profiles?.full_name) ?? "Pembeli";

            return (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#0F172A]">
                      {bName}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      → {tName ?? "Stan"}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-0.5 text-[#F59E0B]">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  {r.comment && (
                    <p className="mt-1.5 text-xs text-[#334155]">{r.comment}</p>
                  )}
                </div>

                <div className="flex gap-2">
                  {tab !== "rejected" && (
                    <button
                      type="button"
                      onClick={() => moderate(r.id, "rejected")}
                      className="rounded-xl border border-[#DC2626] px-3 py-1.5 text-xs font-bold text-[#DC2626]"
                    >
                      Tolak
                    </button>
                  )}
                  {tab !== "approved" && (
                    <button
                      type="button"
                      onClick={() => moderate(r.id, "approved")}
                      className="rounded-xl bg-[#16A34A] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Setujui
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </AdminShell>
  );
}
