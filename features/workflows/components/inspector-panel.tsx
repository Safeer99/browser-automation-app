"use client"

import prettyMilliseconds from "pretty-ms"

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
} from "@/components/ui/code-block"
import type { StepSelection } from "@/features/workflows/components/logs-panel"
import { NodeIcon } from "@/features/workflows/components/right-sidebar"
import { useWorkflowRuns } from "@/features/workflows/components/workflow-runs-provider"

interface InspectorPanelProps {
  selection: StepSelection
}

export function InspectorPanel({ selection }: InspectorPanelProps) {
  const runs = useWorkflowRuns()
  const run = runs.find((r) => r.id === selection.runId)
  const step = run?.steps.find((s) => s.id === selection.stepId)

  if (!step) return null

  const formattedOutput =
    step.output !== undefined ? JSON.stringify(step.output, null, 2) : null

  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <NodeIcon type={step.type} className="size-5" />
          <span className="truncate font-medium">{step.title}</span>
        </div>
        {step.durationMs !== undefined && (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {prettyMilliseconds(step.durationMs)}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {step.error ? (
          <CodeBlock variant="destructive" size="sm">
            <CodeBlockActions>
              <CodeBlockCopyButton value={step.error} />
            </CodeBlockActions>
            <CodeBlockContent wrap>{step.error}</CodeBlockContent>
          </CodeBlock>
        ) : formattedOutput !== null ? (
          <CodeBlock size="sm">
            <CodeBlockActions>
              <CodeBlockCopyButton value={formattedOutput} />
            </CodeBlockActions>
            <CodeBlockContent>{formattedOutput}</CodeBlockContent>
          </CodeBlock>
        ) : (
          <p className="text-xs text-muted-foreground">No output</p>
        )}
      </div>
    </div>
  )
}
