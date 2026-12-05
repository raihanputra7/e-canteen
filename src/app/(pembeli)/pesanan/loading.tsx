import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { OrderListSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function PesananLoading() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-20">
      <NavyHeader title="Riwayat Pesanan" />
      <main className="flex flex-1 flex-col gap-3.5 px-4 py-4">
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
        </div>
        <OrderListSkeleton />
      </main>
      <BottomNav />
    </div>
  );
}
