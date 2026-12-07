import { NavyHeader } from "@/components/ui/header";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Skeleton, StanListSkeleton } from "@/components/ui/skeleton";

export default function BerandaLoading() {
  return (
    <div className="pb-floating-nav mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC]">
      <NavyHeader title="E-Canteen Viktor" variant="beranda" />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top,0px)+92px)] pb-4">
        <Skeleton className="h-11 w-full rounded-2xl" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-28" />
          <div className="flex gap-1.5">
            <Skeleton className="h-7 w-16 rounded-full" />
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
        </div>
        <StanListSkeleton />
      </main>
      <BottomNav />
    </div>
  );
}
