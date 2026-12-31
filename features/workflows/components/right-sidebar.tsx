"use client"

import { useCallback, useRef, useState, useTransition } from "react"
import {
  useOnSelectionChange,
  useReactFlow,
  useStore,
  useStoreApi,
} from "@xyflow/react"
import { Lock, MoreHorizontal, Play, Trash2 } from "lucide-react"
import { toast } from "sonner"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ResizablePanel } from "@/components/ui/resizable"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import {
  deleteWorkflowAction,
  runWorkflowAction,
} from "@/features/workflows/actions"
import { useOrgPro } from "@/features/workflows/hooks/use-org-pro"
import { useUpstreamConnections } from "@/features/workflows/hooks/use-upstream-connections"
import {
  nodeRegistry,
  type NodeDefinition,
  type NodeField,
  type NodeType,
  type StepNodeKind,
  type StepNodeType,
} from "@/features/workflows/nodes/node-registry"
import { validateGraph } from "@/features/workflows/lib/validate-graph"

// This file builds up to the RightSidebar component exported at the bottom: a
// header with workflow actions (delete, run), then two tabs — a Toolbar for
// adding nodes and an Editor for tweaking the selected node. Each helper below is
// defined just above the block that uses it.

// ---------------------------------------------------------------------------
// Shared pieces — used by both the Toolbar and the Editor.
// ---------------------------------------------------------------------------

// The accent-colored icon chip, mirroring the node on the canvas.
export function NodeIcon({
  type,
  className,
}: {
  type: NodeType
  className?: string
}) {
  const def = nodeRegistry[type]
  const Icon = def.icon
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md",
        def.accent,
        className
      )}
    >
      <Icon className="size-3.5" />
    </span>
  )
}

// A titled, scrollable panel. Each tab renders its content inside one.
function Section({
  title,
  icon,
  children,
}: {
  title: string
  icon?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-y border-border bg-card px-3 py-1.5 text-sm font-semibold">
        {icon}
        {title}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Editor tab — edits the fields of the selected node.
// ---------------------------------------------------------------------------

// A single editor field for a node property.
function Field({
  field,
  value,
  onChange,
  onFocus,
  inputRef,
}: {
  field: NodeField
  value: string
  onChange: (value: string) => void
  onFocus: () => void
  inputRef: (el: HTMLInputElement | HTMLTextAreaElement | null) => void
}) {
  if (field.multiline) {
    return (
      <Textarea
        ref={inputRef}
        id={field.key}
        value={value}
        placeholder={field.placeholder}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value)}
      />
    )
  }

  return (
    <Input
      ref={inputRef}
      id={field.key}
      value={value}
      placeholder={field.placeholder}
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

// The Editor tab: one input per field on the selected node, or an empty state.
function Inspector({ node }: { node: StepNodeType | undefined }) {
  const { updateNodeData } = useReactFlow<StepNodeType>()
  const connections = useUpstreamConnections(node)
  const lastEditedRef = useRef<{ nodeId: string; key: string } | null>(null)
  const fieldRefs = useRef<
    Record<string, HTMLInputElement | HTMLTextAreaElement | null>
  >({})

  if (!node) {
    return (
      <Section title="Editor">
        <p className="p-3 text-sm text-muted-foreground">No node selected</p>
      </Section>
    )
  }

  const { type, title, values } = node.data
  const def: NodeDefinition = nodeRegistry[type]

  const insertToken = (token: string) => {
    const hasTouchedField = lastEditedRef.current?.nodeId === node.id
    const targetKey = hasTouchedField
      ? lastEditedRef.current!.key
      : def.fields[0]?.key
    if (!targetKey) return

    const currentValue = values[targetKey] ?? ""
    const el = fieldRefs.current[targetKey]
    const start = hasTouchedField
      ? (el?.selectionStart ?? currentValue.length)
      : currentValue.length
    const end = hasTouchedField
      ? (el?.selectionEnd ?? currentValue.length)
      : currentValue.length
    const nextValue =
      currentValue.slice(0, start) + token + currentValue.slice(end)

    updateNodeData(node.id, {
      values: { ...values, [targetKey]: nextValue },
    })

    if (el) {
      const nextCursor = start + token.length
      requestAnimationFrame(() => {
        el.focus()
        el.setSelectionRange(nextCursor, nextCursor)
      })
    }
  }

  return (
    <Section title={title} icon={<NodeIcon type={type} />}>
      <div className="flex flex-col gap-3 p-3">
        {def.fields.length === 0 ? (
          <p className="text-xs text-muted-foreground">No properties</p>
        ) : (
          def.fields.map((field) => (
            <div key={field.key} className="flex flex-col gap-1.5">
              <Label htmlFor={field.key} className="text-xs">
                {field.label}
                {field.required && <span className="text-destructive">*</span>}
              </Label>
              <Field
                field={field}
                value={values[field.key] ?? ""}
                inputRef={(el) => {
                  fieldRefs.current[field.key] = el
                }}
                onFocus={() => {
                  lastEditedRef.current = { nodeId: node.id, key: field.key }
                }}
                onChange={(value) => {
                  lastEditedRef.current = { nodeId: node.id, key: field.key }
                  updateNodeData(node.id, {
                    values: { ...values, [field.key]: value },
                  })
                }}
              />
            </div>
          ))
        )}

        {connections.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-border pt-3">
            <span className="text-xs font-medium text-muted-foreground">
              Connections
            </span>
            <div className="flex flex-wrap gap-1.5">
              {connections.map((conn) => {
                const sourceDef = nodeRegistry[conn.nodeType]
                const Icon = sourceDef.icon
                return (
                  <button
                    key={conn.token}
                    type="button"
                    onClick={() => insertToken(conn.token)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded",
                        sourceDef.accent
                      )}
                    >
                      <Icon className="size-2.5" />
                    </span>
                    <span className="truncate">{conn.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Toolbar tab — adds nodes to the canvas, grouped by kind.
// ---------------------------------------------------------------------------

// The Toolbar's groups, one accordion section per node kind.
const sections: { kind: StepNodeKind; label: string }[] = [
  { kind: "trigger", label: "Triggers" },
  { kind: "action", label: "Actions" },
]

// Every node type from the registry, filtered into the groups below.
const definitions = Object.values(nodeRegistry)

function nextNodeTitle(type: NodeType, nodes: StepNodeType[]): string {
  const def = nodeRegistry[type]
  const sameType = nodes.filter((node) => node.data.type === type)
  if (sameType.length === 0) return def.label

  const existing = new Set(sameType.map((node) => node.data.title))
  let index = sameType.length + 1
  while (existing.has(`${def.label} ${index}`)) {
    index += 1
  }
  return `${def.label} ${index}`
}

// The Toolbar tab: a button per node type that adds it to the canvas.
function Palette() {
  const { getNodes, addNodes, screenToFlowPosition } =
    useReactFlow<StepNodeType>()
  const store = useStoreApi()
  const { isPro, upgrade } = useOrgPro()

  const add = (type: NodeType) => {
    if (type === "agent" && !isPro) {
      upgrade()
      return
    }

    const def = nodeRegistry[type]
    const nodes = getNodes()

    if (
      def.kind === "trigger" &&
      nodes.some((node) => node.data.kind === "trigger")
    ) {
      toast.error("Only one trigger node is allowed")
      return
    }

    const rect = store.getState().domNode?.getBoundingClientRect()
    const position = rect
      ? screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        })
      : { x: 0, y: 0 }

    addNodes({
      id: crypto.randomUUID(),
      type: "step",
      position,
      data: {
        type,
        kind: def.kind,
        title: nextNodeTitle(type, nodes),
        values: {},
      },
    })
  }

  return (
    <Section title="Toolbar">
      <Accordion
        type="multiple"
        defaultValue={sections.map((s) => s.kind)}
        className="px-3 py-2"
      >
        {sections.map((section) => (
          <AccordionItem
            key={section.kind}
            value={section.kind}
            className="not-last:border-b-0"
          >
            <AccordionTrigger className="py-2 text-xs font-medium text-muted-foreground hover:no-underline">
              {section.label}
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-0.5">
              {definitions
                .filter((def) => def.kind === section.kind)
                .map((def) => {
                  const locked = def.type === "agent" && !isPro
                  return (
                    <Button
                      key={def.type}
                      variant="ghost"
                      onClick={() => add(def.type as NodeType)}
                      title={
                        locked
                          ? "Upgrade to Pro to add the Agent node"
                          : undefined
                      }
                      className={cn(
                        "justify-start gap-2.5 px-1.5 text-xs",
                        locked && "text-muted-foreground"
                      )}
                    >
                      <NodeIcon
                        type={def.type as NodeType}
                        className={locked ? "opacity-60" : undefined}
                      />
                      <span>{def.label}</span>
                      {locked && (
                        <Lock className="ml-auto size-3.5 text-muted-foreground" />
                      )}
                    </Button>
                  )
                })}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Header — workflow-level actions shown above the tabs.
// ---------------------------------------------------------------------------

// The "..." menu for workflow-level actions.
function ActionsMenu({ workflowId }: { workflowId: string }) {
  const [isPending, startTransition] = useTransition()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48">
        <DropdownMenuItem
          variant="destructive"
          disabled={isPending}
          className="text-xs [&_svg:not([class*='size-'])]:size-3.5"
          onSelect={() => {
            startTransition(async () => {
              const result = await deleteWorkflowAction(workflowId)
              if (result?.error) {
                toast.error(result.error)
              }
            })
          }}
        >
          <Trash2 />
          Delete workflow
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Kicks off a run of the current workflow.
function RunButton({ workflowId }: { workflowId: string }) {
  const { getNodes, getEdges } = useReactFlow<StepNodeType>()
  const [isPending, startTransition] = useTransition()

  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={isPending}
      onClick={() => {
        const graph = { nodes: getNodes(), edges: getEdges() }
        const problems = validateGraph(graph)

        if (problems.length > 0) {
          toast.error(problems[0])
          return
        }

        startTransition(async () => {
          await runWorkflowAction({ id: workflowId, graph })
        })
      }}
    >
      <Play fill="primary" />
      Run
    </Button>
  )
}

// ---------------------------------------------------------------------------
// The sidebar itself — header on top, then the Toolbar / Editor tabs.
// ---------------------------------------------------------------------------

export function RightSidebar({ workflowId }: { workflowId: string }) {
  const [tab, setTab] = useState("toolbar")

  const selected = useStore(
    (state) =>
      state.nodes.find((node) => node.selected) as StepNodeType | undefined
  )

  useOnSelectionChange({
    onChange: useCallback(({ nodes }) => {
      if (nodes.length > 0) setTab("editor")
    }, []),
  })

  return (
    <ResizablePanel
      className="bg-background"
      defaultSize="16rem"
      minSize="14rem"
      maxSize="36rem"
      groupResizeBehavior="preserve-pixel-size"
    >
      <Tabs value={tab} onValueChange={setTab} className="size-full gap-0">
        <div className="flex items-center justify-between border-b border-border p-2">
          <ActionsMenu workflowId={workflowId} />
          <RunButton workflowId={workflowId} />
        </div>
        <TabsList className="m-2 w-fit bg-background">
          <TabsTrigger
            value="toolbar"
            className="flex-none rounded-sm data-active:bg-accent! data-active:text-accent-foreground! data-active:shadow-none! dark:data-active:border-transparent!"
          >
            Toolbar
          </TabsTrigger>
          <TabsTrigger
            value="editor"
            className="flex-none rounded-sm data-active:bg-accent! data-active:text-accent-foreground! data-active:shadow-none! dark:data-active:border-transparent!"
          >
            Editor
          </TabsTrigger>
        </TabsList>
        <TabsContent value="toolbar" className="flex min-h-0 flex-col">
          <Palette />
        </TabsContent>
        <TabsContent value="editor" className="flex min-h-0 flex-col">
          <Inspector node={selected} />
        </TabsContent>
      </Tabs>
    </ResizablePanel>
  )
}
