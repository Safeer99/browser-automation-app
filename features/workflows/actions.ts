"use server"

import { auth } from "@clerk/nextjs/server"
import { auth as triggerAuth, tasks } from "@trigger.dev/sdk"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { createWorkflow, deleteWorkflow } from "@/features/workflows/data"
import { liveblocks } from "@/lib/liveblocks"
import type { helloWorldTask } from "@/trigger/example"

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

export async function runWorkflowAction(message?: string) {
  const { orgId } = await auth()
  if (!orgId) {
    throw new Error("No active organization")
  }

  const handle = await tasks.trigger<typeof helloWorldTask>("hello-world", {
    message,
  })

  const publicAccessToken =
    handle.publicAccessToken ??
    (await triggerAuth.createPublicToken({
      scopes: { read: { runs: [handle.id] } },
    }))

  return {
    runId: handle.id,
    publicAccessToken,
  }
}
