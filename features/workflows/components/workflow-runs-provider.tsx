"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"
import { useRealtimeRunsWithTag } from "@trigger.dev/react-hooks"

import type {
  RunStep,
  runWorkflowTask,
} from "@/features/workflows/tasks/run-workflow"

type WorkflowRunsContextValue = {
  steps: RunStep[]
  isLive: boolean
}

const WorkflowRunsContext = createContext<WorkflowRunsContextValue | null>(null)

export function WorkflowRunsProvider({
  workflowId,
  publicAccessToken,
  children,
}: {
  workflowId: string
  publicAccessToken: string
  children: ReactNode
}) {
  const { runs } = useRealtimeRunsWithTag<typeof runWorkflowTask>(
    `workflow:${workflowId}`,
    {
      accessToken: publicAccessToken,
      enabled: Boolean(publicAccessToken),
    }
  )

  const value = useMemo<WorkflowRunsContextValue>(() => {
    const latestRun = runs.reduce<(typeof runs)[number] | undefined>(
      (latest, run) =>
        !latest ||
        new Date(run.createdAt).getTime() >
          new Date(latest.createdAt).getTime()
          ? run
          : latest,
      undefined
    )

    const steps =
      latestRun?.output?.steps ??
      (latestRun?.metadata?.steps as RunStep[] | undefined) ??
      []

    const isLive =
      latestRun?.status === "QUEUED" || latestRun?.status === "EXECUTING"

    return { steps, isLive }
  }, [runs])

  return (
    <WorkflowRunsContext.Provider value={value}>
      {children}
    </WorkflowRunsContext.Provider>
  )
}

export function useLatestRunSteps() {
  const context = useContext(WorkflowRunsContext)
  if (!context) {
    throw new Error(
      "useLatestRunSteps must be used within a WorkflowRunsProvider"
    )
  }
  return context
}
