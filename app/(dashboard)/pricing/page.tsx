import { PricingTable } from "@clerk/nextjs"

export default function PricingPage() {
  return (
    <main className="flex-1 overflow-y-auto px-6 py-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Plans &amp; Billing
          </h1>
          <p className="text-sm text-muted-foreground">
            Choose a plan for your organization to unlock Pro features.
          </p>
        </div>

        <PricingTable for="organization" />
      </div>
    </main>
  )
}
