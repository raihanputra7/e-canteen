import webpush from "web-push";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function sendOrderReadyPush(
  buyerId: string,
  orderId: string,
  orderCode: string,
) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:admin@ecanteen-unpam.ac.id";

  if (!publicKey || !privateKey) {
    return { sent: 0, skipped: true };
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const supabase = createServiceRoleClient();
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", buyerId);

  if (!subs || subs.length === 0) {
    return { sent: 0 };
  }

  let sent = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify({
          title: `Pesanan ${orderCode} Siap Diambil!`,
          body: "Silakan menuju ke stan untuk mengambil pesanan Anda.",
          url: `/pesanan/${orderId}`,
        }),
      );
      sent += 1;
    } catch {
      // Remove expired subscription
      await supabase.from("push_subscriptions").delete().eq("id", sub.id);
    }
  }

  return { sent };
}
