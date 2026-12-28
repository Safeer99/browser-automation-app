import toposort from "toposort"
import { logger, metadata, task } from "@trigger.dev/sdk"
import { browserbase, Stagehand } from "@browserbasehq/stagehand"

import { getWorkflow } from "@/features/workflows/data"
import {
  interpolate,
  type NodeOutputs,
} from "@/features/workflows/lib/interpolate"
import { nodeExecutors } from "@/features/workflows/nodes/node-executors"

export type RunStep = {
  id: string
  status: "pending" | "running" | "done" | "failed"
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

    const steps: RunStep[] = order.map((id) => ({ id, status: "pending" }))
    metadata.set("steps", steps)

    const updateStep = (id: string, status: RunStep["status"]) => {
      const step = steps.find((s) => s.id === id)
      if (step) step.status = status
      metadata.set(
        "steps",
        steps.map((s) => ({ ...s }))
      )
    }

    // The run owns one Browserbase session, opened lazily on the first browser step
    // and reused by every later one, so the recording spans the whole flow. The
    // LLM routes through Browserbase's Model Gateway (BROWSERBASE_API_KEY), so no
    // seperate provider key is needed.

    let browser: Awaited<ReturnType<typeof browserbase.launch>> | undefined
    let stagehand: Stagehand | undefined

    const getStagehand = async () => {
      if (stagehand) return stagehand
      browser = await browserbase.launch({
        apiKey: process.env.BROWSERBASE_API_KEY!,
      })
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

        updateStep(id, "running")
        await metadata.flush()

        try {
          const executor = nodeExecutors[node.data.type]
          if (executor) {
            const values = Object.fromEntries(
              Object.entries(node.data.values).map(([key, value]) => [
                key,
                interpolate(value, outputs),
              ])
            )
            outputs[id] = await executor({ values, getStagehand })
          }
          updateStep(id, "done")
        } catch (error) {
          updateStep(id, "failed")
          await metadata.flush()
          throw error
        }
      }
    } finally {
      await stagehand?.close()
      await browser?.close()
    }

    return { steps }
  },
})
