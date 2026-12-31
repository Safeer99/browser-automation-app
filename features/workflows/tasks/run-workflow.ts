import toposort from "toposort"
import { logger, metadata, task } from "@trigger.dev/sdk"
import { browserbase, Stagehand } from "@browserbasehq/stagehand"

import { getWorkflow } from "@/features/workflows/data"
import {
  interpolate,
  type NodeOutputs,
} from "@/features/workflows/lib/interpolate"
import { nodeExecutors } from "@/features/workflows/nodes/node-executors"
import type { NodeType } from "@/features/workflows/nodes/node-registry"

export type RunStep = {
  id: string
  type: NodeType
  title: string
  status: "pending" | "running" | "done" | "failed"
  durationMs?: number
  output?: unknown
  error?: string
}

export const runWorkflowTask = task({
  id: "run-workflow",
  run: async ({ workflowId, orgId }: { workflowId: string; orgId: string }) => {
    const workflow = await getWorkflow(orgId, workflowId)
    if (!workflow?.graph) throw new Error(`Workflow ${workflowId} has no graph`)

    const { nodes, edges } = workflow.graph
    const byId = new Map(nodes.map((n) => [n.id, n]))

    // Run only connected nodes - anything touching an edge.
    // Orphans dropped on the canvas are skipped.
    // Toposort orders them and throws on a cycle.
    const connected = new Set(edges.flatMap((e) => [e.source, e.target]))

    const order = toposort
      .array(
        nodes.map((n) => n.id),
        edges.map((e) => [e.source, e.target])
      )
      .filter((id) => connected.has(id))

    logger.log(`Running workflow ${workflow.name}`, { steps: order.length })

    const steps: RunStep[] = order.map((id) => {
      const node = byId.get(id)!
      return {
        id,
        type: node.data.type,
        title: node.data.title,
        status: "pending",
      }
    })
    metadata.set("steps", JSON.parse(JSON.stringify(steps)))

    const updateStep = (id: string, patch: Partial<Omit<RunStep, "id">>) => {
      const step = steps.find((s) => s.id === id)
      if (step) Object.assign(step, patch)
      metadata.set("steps", JSON.parse(JSON.stringify(steps)))
    }

    // The run owns one Browserbase session, opened lazily on the first browser step
    // and reused by every later one, so the recording spans the whole flow. The
    // LLM routes through Browserbase's Model Gateway (BROWSERBASE_API_KEY), so no
    // seperate provider key is needed.

    let browser: Awaited<ReturnType<typeof browserbase.launch>> | undefined
    let stagehand: Stagehand | undefined
    let sessionId: string | undefined

    const getStagehand = async () => {
      if (stagehand) return stagehand
      browser = await browserbase.launch({
        apiKey: process.env.BROWSERBASE_API_KEY!,
      })
      sessionId = browser.sessionId
      stagehand = await Stagehand.create({
        browser,
        apiKey: process.env.BROWSERBASE_API_KEY!,
        model: { modelName: "google/gemini-2.5-flash" },
        logging: { level: "off" },
      })
      return stagehand
    }

    try {
      const outputs: NodeOutputs = {}

      for (const id of order) {
        const node = byId.get(id)!
        logger.log(`Running step: ${node.data.title}`)

        const startedAt = Date.now()
        updateStep(id, { status: "running" })
        await metadata.flush()

        try {
          const executor = nodeExecutors[node.data.type]
          let output: unknown
          if (executor) {
            const values = Object.fromEntries(
              Object.entries(node.data.values).map(([key, value]) => [
                key,
                interpolate(value, outputs),
              ])
            )
            output = await executor({ values, getStagehand })
            outputs[id] = output
          }
          updateStep(id, {
            status: "done",
            durationMs: Date.now() - startedAt,
            ...(output !== undefined ? { output } : {}),
          })
        } catch (error) {
          updateStep(id, {
            status: "failed",
            durationMs: Date.now() - startedAt,
            error: error instanceof Error ? error.message : String(error),
          })
          await metadata.flush()
          throw error
        }
      }
    } finally {
      await stagehand?.close()
      await browser?.close()
    }

    return { steps, sessionId }
  },
})
