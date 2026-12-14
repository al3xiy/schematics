import { Skeleton } from "@/components/ui/skeleton"

export default function DesignLoading() {
  return (
    <div className="flex h-svh w-full flex-col bg-sheet">
      <div className="flex h-14 items-center justify-between border-b border-rule px-4">
        <Skeleton className="h-5 w-40 rounded-none" />
        <Skeleton className="h-8 w-64 rounded-none" />
      </div>
      <div className="flex flex-1">
        <div className="hidden w-60 border-r border-rule p-4 md:block">
          <Skeleton className="mb-4 h-8 w-full rounded-none" />
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="mb-2 h-7 w-full rounded-none" />
          ))}
        </div>
        <Skeleton className="m-4 h-full flex-1 rounded-none" />
        <div className="hidden w-80 border-l border-rule p-4 md:block">
          <Skeleton className="mb-4 h-9 w-full rounded-none" />
          <Skeleton className="h-40 w-full rounded-none" />
        </div>
      </div>
    </div>
  )
}
