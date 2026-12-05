"use client";

import { useParams, useRouter } from "next/navigation";
import { Bike, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { NavyHeader } from "@/components/ui/header";
import { Button } from "@/components/ui/button";
import { toastNetworkError } from "@/lib/toast";

const QUICK_TAGS = [
  "Rasa enak",
  "Cepat saji",
  "Porsi pas",
  "Harga terjangkau",
  "Bersih",
];

const COURIER_TAGS = ["Cepat sampai", "Ramah", "Makanan rapi", "Komunikatif"];

export default function UlasanPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [courierId, setCourierId] = useState<string | null>(null);

  const [rating, setRating] = useState(5);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [courierRating, setCourierRating] = useState(5);
  const [courierTags, setCourierTags] = useState<string[]>([]);
  const [courierComment, setCourierComment] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    Promise.all([
      supabase
        .from("orders")
        .select("tenant_id, order_type, courier_id")
        .eq("id", orderId)
        .single(),
      supabase.from("reviews").select("id").eq("order_id", orderId).maybeSingle(),
    ]).then(([{ data }, { data: rev }]) => {
      if (data) {
        setTenantId(data.tenant_id);
        if (data.order_type === "delivery" && data.courier_id) {
          setCourierId(data.courier_id);
        }
      }
      if (rev) {
        setAlreadyReviewed(true);
      }
    });
  }, [orderId]);

  const toggleTag = (t: string) => {
    setTags((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  };

  const toggleCourierTag = (t: string) => {
    setCourierTags((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || alreadyReviewed) return;
    setSubmitting(true);
    setMessage(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("reviews").insert({
        order_id: orderId,
        buyer_id: user.id,
        tenant_id: tenantId,
        rating,
        tags,
        comment: comment.trim() || null,
        is_anonymous: isAnonymous,
        status: "pending",
      });

      if (error) {
        setMessage(error.message);
        toast.error(error.message);
        return;
      }

      if (courierId) {
        const { error: cErr } = await supabase.from("courier_reviews").insert({
          order_id: orderId,
          buyer_id: user.id,
          courier_id: courierId,
          rating: courierRating,
          tags: courierTags,
          comment: courierComment.trim() || null,
        });
        if (cErr) {
          toast.error(`Ulasan stan terkirim, namun rating kurir gagal: ${cErr.message}`);
          return;
        }
      }

      toast.success("Terima kasih! Ulasan Anda berhasil dikirim.");
      setMessage("Ulasan akan ditinjau admin sebelum tampil.");
      setTimeout(() => router.push(`/pesanan/${orderId}`), 1500);
    } catch {
      toastNetworkError("Gagal mengirim ulasan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Beri Ulasan" backHref={`/pesanan/${orderId}`} />

      <main className="flex flex-1 flex-col px-5 py-6">
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5">
          {/* Tenant Rating */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <p className="mb-2 text-sm font-bold text-[#0F172A]">
                Bagaimana pesananmu dari stan?
              </p>
              <div className="flex justify-center gap-2 py-1">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    aria-label={`Bintang stan ${num}`}
                    className="p-1"
                  >
                    <Star
                      className={`h-8 w-8 ${
                        num <= rating
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <p className="text-center text-xs font-semibold text-[#64748B]">
                Rating Stan {rating} dari 5
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-[#334155]">Tag cepat</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTag(t)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      tags.includes(t)
                        ? "bg-[#002F63] text-white"
                        : "border border-slate-300 bg-white text-slate-600"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs font-bold text-[#334155]">
                <span>Komentar stan (opsional)</span>
                <span className="text-[#64748B]">{comment.length}/200</span>
              </div>
              <textarea
                maxLength={200}
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tulis pengalaman Anda..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm focus:border-[#002F63] focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-xs font-bold text-[#0F172A]">
                Kirim sebagai anonim
              </span>
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-4 w-4 accent-[#002F63]"
              />
            </label>
          </div>

          {/* Courier Rating (only for delivery orders with courier) */}
          {courierId && (
            <div className="space-y-4 rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2">
                <Bike className="h-4 w-4 text-[#D97706]" />
                <p className="text-sm font-extrabold text-[#002F63]">
                  Rating Kurir Mahasiswa
                </p>
              </div>

              <div className="flex justify-center gap-2 py-1">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setCourierRating(num)}
                    aria-label={`Bintang kurir ${num}`}
                    className="p-1"
                  >
                    <Star
                      className={`h-8 w-8 ${
                        num <= courierRating
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <p className="text-center text-xs font-semibold text-[#64748B]">
                Rating Kurir {courierRating} dari 5
              </p>

              <div className="flex flex-wrap gap-2">
                {COURIER_TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleCourierTag(t)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      courierTags.includes(t)
                        ? "bg-[#F59E0B] text-[#0F172A]"
                        : "border border-slate-300 bg-white text-slate-600"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <textarea
                maxLength={200}
                rows={2}
                value={courierComment}
                onChange={(e) => setCourierComment(e.target.value)}
                placeholder="Komentar untuk kurir (opsional)..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm focus:border-[#002F63] focus:outline-none"
              />
            </div>
          )}

          {alreadyReviewed && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              Anda sudah melakukan rating untuk pesanan ini.
            </p>
          )}

          {message && (
            <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-[#002F63]">
              {message}
            </p>
          )}

          <div className="mt-auto">
            <Button
              type="submit"
              fullWidth
              loading={submitting}
              disabled={alreadyReviewed}
            >
              {alreadyReviewed
                ? "Anda sudah melakukan rating"
                : submitting
                  ? "Mengirim..."
                  : "Kirim Ulasan"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
