import { Skeleton } from "@/components/ui/skeleton"

export default function DashboardLoading() {
  return (
    <div className="min-h-svh bg-sheet">
      <div className="border-b border-rule">
        <div className="page-grid flex h-16 items-center justify-between">
          <Skeleton className="h-5 w-28 rounded-none" />
          <Skeleton className="h-8 w-24 rounded-none" />
        </div>
      </div>
      <div className="page-grid py-12">
        <div className="flex flex-col gap-3 border-b border-rule pb-8">
          <Skeleton className="h-10 w-56 rounded-none" />
          <Skeleton className="h-5 w-96 max-w-full rounded-none" />
        </div>
        <div className="flex flex-col gap-3 pt-6">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-none" />
          ))}
        </div>
      </div>
    </div>
  )
}
