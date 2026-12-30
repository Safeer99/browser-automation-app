import type { Stagehand } from "@browserbasehq/stagehand"
import { z } from "zod/v4"

const MAX_STEPS = 10

const StepPlanSchema = z.object({
  completed: z.boolean(),
  success: z.boolean(),
  summary: z.string(),
  nextAction: z.string().optional(),
})

export async function agent({
  stagehand,
  instruction,
}: {
  stagehand: Stagehand
  instruction: string
}) {
  const history: string[] = []
  let lastActionKey: string | null = null

  for (let step = 0; step < MAX_STEPS; step++) {
    const page = await stagehand.browser.context.activePage()
    const currentUrl = (await page?.url()) ?? ""
    const historyBlock =
      history.length > 0
        ? `Actions already completed (do NOT repeat these; advance to the next step):\n${history
            .map((entry, index) => `${index + 1}. ${entry}`)
            .join("\n")}`
        : "No actions have been taken yet."

    const { data } = await stagehand.extract(
      `Goal: "${instruction}"\n` +
        `Current URL: ${currentUrl}\n` +
        `${historyBlock}\n\n` +
        `Evaluate the current page and the completed actions above against the goal. ` +
        `If the entire goal is finished (succeeded or failed), set completed=true, success accordingly, and summarize the outcome. ` +
        `Otherwise set completed=false, success=false, summarize progress so far, and provide the single next atomic action (nextAction) that has NOT already been done.`,
      // Stagehand bundles its own nested zod copy, so align the schema type.
      StepPlanSchema as unknown as Parameters<Stagehand["extract"]>[1]
    )
    const plan = StepPlanSchema.parse(data)

    if (plan.completed) {
      return {
        success: plan.success,
        message: plan.summary,
        completed: true,
      }
    }

    if (!plan.nextAction) {
      return {
        success: false,
        message: plan.summary || "No next action could be determined.",
        completed: false,
      }
    }

    const { data: actions } = await stagehand.observe(plan.nextAction)
    const [action] = actions
    if (!action) {
      return {
        success: false,
        message: `Could not find a matching element for: ${plan.nextAction}`,
        completed: false,
      }
    }

    const actionKey = JSON.stringify([
      action.selector,
      action.method ?? "",
      action.arguments ?? [],
    ])
    if (actionKey === lastActionKey) {
      return {
        success: false,
        message: `Stopped to avoid repeating the same action: ${plan.nextAction}`,
        completed: false,
      }
    }

    const { data: actResult } = await stagehand.act(action)
    if (!actResult.success) {
      return {
        success: false,
        message: actResult.message,
        completed: false,
      }
    }

    lastActionKey = actionKey
    history.push(`${plan.nextAction} -> ${actResult.message}`)
  }

  return {
    success: false,
    message: `Reached maximum steps (${MAX_STEPS}) without completing the task.`,
    completed: false,
  }
}
