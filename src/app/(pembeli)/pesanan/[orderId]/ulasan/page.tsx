"use client";

import { useParams, useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { NavyHeader } from "@/components/ui/header";
import { Button } from "@/components/ui/button";

const QUICK_TAGS = [
  "Rasa enak",
  "Cepat saji",
  "Porsi pas",
  "Harga terjangkau",
  "Bersih",
];

export default function UlasanPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("orders")
      .select("tenant_id")
      .eq("id", orderId)
      .single()
      .then(({ data }) => {
        if (data) setTenantId(data.tenant_id);
      });
  }, [orderId]);

  const toggleTag = (t: string) => {
    setTags((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSubmitting(true);
    setMessage(null);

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

    setSubmitting(false);
    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Ulasan akan ditinjau admin sebelum tampil.");
      setTimeout(() => router.push(`/pesanan/${orderId}`), 1500);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="Beri Ulasan" backHref={`/pesanan/${orderId}`} />

      <main className="flex flex-1 flex-col px-5 py-6">
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5">
          <div>
            <p className="mb-2 text-sm font-bold text-[#0F172A]">
              Bagaimana pesananmu?
            </p>
            <div className="flex justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  aria-label={`Bintang ${num}`}
                  className="p-1"
                >
                  <Star
                    className={`h-9 w-9 ${
                      num <= rating
                        ? "fill-[#F59E0B] text-[#F59E0B]"
                        : "text-slate-300"
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="text-center text-xs font-semibold text-[#64748B]">
              Rating {rating} dari 5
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
              <span>Komentar (opsional)</span>
              <span className="text-[#64748B]">{comment.length}/200</span>
            </div>
            <textarea
              maxLength={200}
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tulis pengalaman Anda..."
              className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm focus:border-[#002F63] focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5">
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

          {message && (
            <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-[#002F63]">
              {message}
            </p>
          )}

          <div className="mt-auto">
            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? "Mengirim..." : "Kirim Ulasan"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
