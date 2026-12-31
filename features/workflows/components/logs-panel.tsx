"use client"

import { Lock, Video } from "lucide-react"
import prettyMilliseconds from "pretty-ms"

import { Spinner } from "@/components/ui/spinner"
import { NodeIcon } from "@/features/workflows/components/right-sidebar"
import { useWorkflowRuns } from "@/features/workflows/components/workflow-runs-provider"
import { useOrgPro } from "@/features/workflows/hooks/use-org-pro"
import { cn } from "@/lib/utils"

export type ConsoleSelection =
  | { kind: "step"; runId: string; stepId: string }
  | { kind: "replay"; runId: string }

const FAILED_RUN_STATUSES = new Set([
  "FAILED",
  "CRASHED",
  "TIMED_OUT",
  "SYSTEM_FAILURE",
  "INTERRUPTED",
])

interface LogsPanelProps {
  selected: ConsoleSelection | null
  onSelect: (selection: ConsoleSelection) => void
}

export function LogsPanel({ selected, onSelect }: LogsPanelProps) {
  const runs = useWorkflowRuns()
  const { isPro, upgrade } = useOrgPro()

  if (runs.length === 0) {
    return (
      <div className="flex size-full items-center justify-center p-4 text-sm text-muted-foreground">
        No runs yet
      </div>
    )
  }

  return (
    <div className="flex size-full flex-col overflow-y-auto divide-y divide-border">
      {runs.map((run) => {
        const isRunFailed = FAILED_RUN_STATUSES.has(run.status)

        return (
          <div key={run.id} className="flex flex-col">
            <div className="flex items-center justify-between gap-2 bg-muted/40 px-3 py-1.5 text-xs">
              <div className="flex items-center gap-2">
                {run.isLive && <Spinner className="size-3 text-blue-500" />}
                <span
                  className={cn(
                    "font-medium",
                    isRunFailed ? "text-destructive" : "text-foreground"
                  )}
                >
                  {run.status}
                </span>
                <span className="text-muted-foreground">
                  {new Date(run.createdAt).toLocaleTimeString()}
                </span>
              </div>
              {run.durationMs > 0 && (
                <span className="text-muted-foreground tabular-nums">
                  {prettyMilliseconds(run.durationMs)}
                </span>
              )}
            </div>

            {run.steps.length === 0 && run.error ? (
              <div className="px-3 py-2 text-xs text-destructive">
                {run.error}
              </div>
            ) : (
              <div className="flex flex-col py-1">
                {run.steps.map((step) => {
                  const isRunning = run.isLive && step.status === "running"
                  const isFailed = step.status === "failed"
                  const isPending = step.status === "pending"
                  const isSelected =
                    selected?.kind === "step" &&
                    selected.runId === run.id &&
                    selected.stepId === step.id

                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() =>
                        onSelect({ kind: "step", runId: run.id, stepId: step.id })
                      }
                      aria-pressed={isSelected}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-left text-xs transition-colors hover:bg-accent/60",
                        isPending && "opacity-50",
                        isFailed && "text-destructive",
                        isSelected && "bg-accent text-accent-foreground"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <NodeIcon type={step.type} className="size-5" />
                        <span className="truncate font-medium">
                          {step.title}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isRunning && (
                          <Spinner className="size-3.5 text-blue-500" />
                        )}
                        {step.durationMs !== undefined && (
                          <span
                            className={cn(
                              "tabular-nums",
                              isFailed
                                ? "text-destructive"
                                : "text-muted-foreground"
                            )}
                          >
                            {prettyMilliseconds(step.durationMs)}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
                {!run.isLive && run.sessionId && (
                  <button
                    type="button"
                    onClick={() =>
                      isPro
                        ? onSelect({ kind: "replay", runId: run.id })
                        : upgrade()
                    }
                    aria-pressed={
                      isPro &&
                      selected?.kind === "replay" &&
                      selected.runId === run.id
                    }
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-left text-xs transition-colors hover:bg-accent/60",
                      !isPro && "text-muted-foreground",
                      isPro &&
                        selected?.kind === "replay" &&
                        selected.runId === run.id &&
                        "bg-accent text-accent-foreground"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-sm bg-muted text-muted-foreground",
                          !isPro && "opacity-60"
                        )}
                      >
                        <Video className="size-3" />
                      </span>
                      <span className="truncate font-medium">Replay</span>
                    </div>
                    {!isPro && (
                      <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                        <Lock className="size-3" />
                        <span>Upgrade to Pro</span>
                      </span>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
