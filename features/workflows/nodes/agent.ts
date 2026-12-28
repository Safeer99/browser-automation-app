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
  for (let step = 0; step < MAX_STEPS; step++) {
    const { data } = await stagehand.extract(
      `Evaluate the current page against this goal: "${instruction}". ` +
        `If the goal is finished (succeeded or failed), set completed=true, success accordingly, and summarize the outcome. ` +
        `Otherwise set completed=false, success=false, summarize progress, and provide a single atomic nextAction to perform.`,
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

    const { data: actResult } = await stagehand.act(action)
    if (!actResult.success) {
      return {
        success: false,
        message: actResult.message,
        completed: false,
      }
    }
  }

  return {
    success: false,
    message: `Reached maximum steps (${MAX_STEPS}) without completing the task.`,
    completed: false,
  }
}
