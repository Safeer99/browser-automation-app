"use client"

import { useMemo } from "react"
import { getIncomers, useEdges, useNodes } from "@xyflow/react"

import {
  nodeRegistry,
  type NodeType,
  type StepNodeType,
} from "@/features/workflows/nodes/node-registry"

export type UpstreamConnection = {
  token: string
  label: string
  nodeType: NodeType
}

/**
 * Returns every output exposed by nodes upstream of `node`, walking all
 * incoming edges recursively and recomputing as nodes or edges change.
 */
export function useUpstreamConnections(
  node?: StepNodeType | null
): UpstreamConnection[] {
  const nodes = useNodes<StepNodeType>()
  const edges = useEdges()

  return useMemo(() => {
    if (!node) return []

    const visited = new Set<string>([node.id])
    const queue: StepNodeType[] = [node]
    const connections: UpstreamConnection[] = []

    while (queue.length > 0) {
      const current = queue.shift()!
      for (const parent of getIncomers(current, nodes, edges)) {
        if (visited.has(parent.id)) continue
        visited.add(parent.id)
        queue.push(parent)

        const outputs = nodeRegistry[parent.data.type]?.outputs ?? []
        for (const output of outputs) {
          connections.push({
            token: `{{ ${parent.id}.${output.path} }}`,
            label: `${parent.data.title} · ${output.label}`,
            nodeType: parent.data.type,
          })
        }
      }
    }

    return connections
  }, [node, nodes, edges])
}
