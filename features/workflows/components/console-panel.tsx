"use client"

import { useState } from "react"

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { InspectorPanel } from "@/features/workflows/components/inspector-panel"
import {
  LogsPanel,
  type ConsoleSelection,
} from "@/features/workflows/components/logs-panel"

export function ConsolePanel() {
  const [selected, setSelected] = useState<ConsoleSelection | null>(null)

  const handleSelect = (next: ConsoleSelection) => {
    setSelected((prev) => {
      if (!prev || prev.kind !== next.kind || prev.runId !== next.runId) {
        return next
      }
      if (prev.kind === "step" && next.kind === "step") {
        return prev.stepId === next.stepId ? null : next
      }
      return null
    })
  }

  return (
    <ResizablePanelGroup
      orientation="horizontal"
      className="size-full bg-background"
    >
      <ResizablePanel minSize="12rem">
        <LogsPanel selected={selected} onSelect={handleSelect} />
      </ResizablePanel>
      {selected && (
        <>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize="45%" minSize="12rem">
            <InspectorPanel selection={selected} />
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  )
}
