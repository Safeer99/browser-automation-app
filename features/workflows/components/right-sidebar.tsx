"use client"

import { useState, useTransition } from "react"
import { useRealtimeRun } from "@trigger.dev/react-hooks"
import { PlayIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { runWorkflowAction } from "@/features/workflows/actions"
import type { helloWorldTask } from "@/trigger/example"

interface ActiveRun {
  runId: string
  publicAccessToken: string
}

function RunFeedback({ runId, publicAccessToken }: ActiveRun) {
  const { run, error } = useRealtimeRun<typeof helloWorldTask>(runId, {
    accessToken: publicAccessToken,
  })

  if (error) {
    return (
      <p className="text-xs text-destructive">
        Realtime error: {error.message}
      </p>
    )
  }

  if (!run) {
    return (
      <p className="text-xs text-muted-foreground">
        Connecting to run <code className="font-mono">{runId}</code>...
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-1 rounded-md border p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">Status</span>
        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
          {run.status}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 text-muted-foreground">
        <span>Run ID</span>
        <code className="truncate font-mono">{run.id}</code>
      </div>
      {run.output?.message ? (
        <div className="mt-1 border-t pt-1.5 text-foreground">
          <span className="font-medium">Output: </span>
          <span>{run.output.message}</span>
        </div>
      ) : null}
      {run.error ? (
        <p className="mt-1 text-destructive">
          {run.error.message ?? "Task failed"}
        </p>
      ) : null}
    </div>
  )
}

export function RightSidebar() {
  const [isPending, startTransition] = useTransition()
  const [activeRun, setActiveRun] = useState<ActiveRun | null>(null)
  const [error, setError] = useState<string | null>(null)

  function handleRun() {
    setError(null)
    startTransition(async () => {
      try {
        const result = await runWorkflowAction()
        setActiveRun(result)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to run workflow")
      }
    })
  }

  return (
    <div className="flex size-full flex-col gap-3 p-4">
      <Button onClick={handleRun} disabled={isPending}>
        <PlayIcon data-icon="inline-start" />
        {isPending ? "Starting..." : "Run"}
      </Button>
      {activeRun ? (
        <RunFeedback
          key={activeRun.runId}
          runId={activeRun.runId}
          publicAccessToken={activeRun.publicAccessToken}
        />
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
