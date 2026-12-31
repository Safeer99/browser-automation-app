"use server"

import { auth } from "@clerk/nextjs/server"
import { runs, tasks } from "@trigger.dev/sdk"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { liveblocks } from "@/lib/liveblocks"
import type { WorkflowGraph } from "@/lib/db/schema"

import type { runWorkflowTask } from "@/features/workflows/tasks/run-workflow"
import {
  createWorkflow,
  deleteWorkflow,
  saveWorkflowGraph,
} from "@/features/workflows/data"

export async function createWorkflowAction(name: string) {
  const { orgId } = await auth()
  if (!orgId) {
    throw new Error("No active organization")
  }

  const workflow = await createWorkflow(orgId, name)

  revalidatePath("/", "layout")
  redirect(`/workflows/${workflow.id}`)
}

export async function deleteWorkflowAction(id: string) {
  const { orgId } = await auth()
  if (!orgId) {
    return { error: "No active organization" }
  }

  const deleted = await deleteWorkflow(orgId, id)
  if (!deleted) {
    return { error: "Workflow not found" }
  }

  try {
    await liveblocks.deleteRoom(id)
  } catch (error) {
    const status = (error as { status?: number })?.status
    if (status !== 404) {
      return { error: "Failed to delete workflow room" }
    }
  }

  revalidatePath("/", "layout")
  redirect("/")
}

export async function runWorkflowAction({
  id,
  graph,
}: {
  id: string
  graph: WorkflowGraph
}) {
  const { orgId, has } = await auth()
  if (!orgId) {
    throw new Error("No active organization")
  }

  const hasAgentNode = graph.nodes.some((node) => node.data.type === "agent")
  if (hasAgentNode && !has({ plan: "pro" })) {
    throw new Error("Pro plan required to run workflows with an Agent node")
  }

  await saveWorkflowGraph({ orgId, id, graph })

  const handle = await tasks.trigger<typeof runWorkflowTask>(
    "run-workflow",
    {
      workflowId: id,
      orgId,
    },
    {
      tags: [`workflow:${id}`],
    }
  )

  return handle
}

export async function cancelWorkflowRunAction(runId: string) {
  const { orgId } = await auth()
  if (!orgId) {
    throw new Error("No active organization")
  }
  await runs.cancel(runId)
}
