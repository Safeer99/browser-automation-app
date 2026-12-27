export type NodeOutputs = Record<string, unknown>

const PLACEHOLDER = /\{\{([\s\S]*?)\}\}/g

function getByPath(root: NodeOutputs, path: string): unknown {
  const keys = path
    .trim()
    .replace(/\[(['"]?)([^'"\]]+)\1\]/g, ".$2")
    .split(".")
    .filter(Boolean)

  if (keys.length === 0) return undefined

  let current: unknown = root
  for (const key of keys) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== "object" ||
      !Object.prototype.hasOwnProperty.call(current, key)
    ) {
      return undefined
    }
    current = (current as NodeOutputs)[key]
  }

  return current
}

/**
 * Replaces `{{ path }}` placeholders in `template` using values looked up
 * from `outputs` (keyed by node id). Missing/nullish values become `""`,
 * and objects/arrays are serialized with `JSON.stringify`.
 */
export function interpolate(template: string, outputs: NodeOutputs): string {
  return template.replace(PLACEHOLDER, (_match, rawPath: string) => {
    const value = getByPath(outputs, rawPath)
    if (value === undefined || value === null) return ""
    if (typeof value === "object") return JSON.stringify(value)
    return String(value)
  })
}
