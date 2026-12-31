"use client"

import { useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@clerk/nextjs"

export const PRICING_PATH = "/pricing"

/**
 * Reports whether the active organization is subscribed to the `pro` plan
 * and provides a helper to navigate to the organization pricing page.
 */
export function useOrgPro() {
  const router = useRouter()
  const { isLoaded, orgId, has } = useAuth()

  const isPro = Boolean(isLoaded && orgId && has?.({ plan: "pro" }))

  const upgrade = useCallback(() => {
    router.push(PRICING_PATH)
  }, [router])

  return {
    isPro,
    isLoaded,
    upgrade,
    pricingHref: PRICING_PATH,
  }
}
