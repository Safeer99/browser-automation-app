"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"
import { useRealtimeRunsWithTag } from "@trigger.dev/react-hooks"

import type {
  RunStep,
  runWorkflowTask,
} from "@/features/workflows/tasks/run-workflow"

type TriggerRun = ReturnType<
  typeof useRealtimeRunsWithTag<typeof runWorkflowTask>
>["runs"][number]

export type WorkflowRun = {
  id: string
  status: TriggerRun["status"]
  isLive: boolean
  createdAt: Date
  startedAt?: Date
  finishedAt?: Date
  durationMs: number
  steps: RunStep[]
  sessionId?: string
  error?: string
}

type WorkflowRunsContextValue = {
  runs: WorkflowRun[]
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
    const workflowRuns: WorkflowRun[] = [...runs]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .map((run) => ({
        id: run.id,
        status: run.status,
        isLive: run.status === "QUEUED" || run.status === "EXECUTING",
        createdAt: run.createdAt,
        startedAt: run.startedAt,
        finishedAt: run.finishedAt,
        durationMs: run.durationMs,
        steps:
          run.output?.steps ??
          (run.metadata?.steps as RunStep[] | undefined) ??
          [],
        sessionId: run.output?.sessionId,
        error: run.error?.message,
      }))

    const latestRun = workflowRuns[0]

    return {
      runs: workflowRuns,
      steps: latestRun?.steps ?? [],
      isLive: latestRun?.isLive ?? false,
    }
  }, [runs])

  return (
    <WorkflowRunsContext.Provider value={value}>
      {children}
    </WorkflowRunsContext.Provider>
  )
}

export function useWorkflowRuns() {
  const context = useContext(WorkflowRunsContext)
  if (!context) {
    throw new Error(
      "useWorkflowRuns must be used within a WorkflowRunsProvider"
    )
  }
  return context.runs
}

export function useLatestRunSteps() {
  const context = useContext(WorkflowRunsContext)
  if (!context) {
    throw new Error(
      "useLatestRunSteps must be used within a WorkflowRunsProvider"
    )
  }
  return { steps: context.steps, isLive: context.isLive }
}
