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
  type StepSelection,
} from "@/features/workflows/components/logs-panel"

export function ConsolePanel() {
  const [selected, setSelected] = useState<StepSelection | null>(null)

  const handleSelect = (next: StepSelection) => {
    setSelected((prev) =>
      prev?.runId === next.runId && prev?.stepId === next.stepId ? null : next
    )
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
