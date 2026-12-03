import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendOrderReadyPush } from "@/lib/push";

const bodySchema = z.object({
  orderId: z.string().uuid(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid orderId" }, { status: 400 });
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, order_code, buyer_id, tenants!inner(owner_id)")
    .eq("id", parsed.data.orderId)
    .single();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const result = await sendOrderReadyPush(
    order.buyer_id,
    order.id,
    order.order_code,
  );
  return NextResponse.json(result);
}
