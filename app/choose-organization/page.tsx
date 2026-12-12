import { TaskChooseOrganization } from "@clerk/nextjs"
import { Suspense } from "react"

export default function ChooseOrganizationPage() {
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <Suspense>
        <TaskChooseOrganization redirectUrlComplete="/" />
      </Suspense>
    </div>
  )
}
