import { NavyHeader } from "@/components/ui/header";
import { MenuListSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function StanLoading() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F8FAFC] pb-24">
      <NavyHeader title="Memuat Stan..." backHref="/beranda" />
      <main className="flex flex-1 flex-col gap-3.5 px-4 py-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
        <MenuListSkeleton />
      </main>
    </div>
  );
}
