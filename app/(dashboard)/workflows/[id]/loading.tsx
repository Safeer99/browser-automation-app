import { Spinner } from "@/components/ui/spinner"

export default function Loading() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center">
      <Spinner className="size-6 text-muted-foreground" />
    </main>
  )
}
