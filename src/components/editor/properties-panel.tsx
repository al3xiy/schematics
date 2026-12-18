"use client"

import { useEffect, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, type Resolver } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { CATALOG, GROUP_CATALOG } from "@/lib/graph/catalog"
import {
  EDGE_PROTOCOLS,
  ELEMENT_COLORS,
  isFlowNodeKind,
  type AnnotationDevice,
  type EdgeProtocol,
  type ElementColor,
  type GraphAnnotation,
  type GraphEdge,
  type GraphGroup,
  type GraphNode,
  type NodeKind,
} from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"
import { snap } from "@/lib/graph/flow-adapter"

const optionalText = z
  .string()
  .max(60)
  .optional()
  .or(z.literal(""))

const colorSchema = z.enum([...ELEMENT_COLORS, "auto"])

const nodeFormSchema = z.object({
  label: z.string().trim().min(1, "Give the component a label.").max(60),
  detail: optionalText,
  replicas: z.coerce.number().int().min(1).max(64),
  technology: optionalText,
  color: colorSchema,
  region: optionalText,
  notes: z.string().max(500).optional().or(z.literal("")),
  stateful: z.boolean(),
  authRequired: z.boolean(),
  rateLimited: z.boolean(),
  hasDeadLetterQueue: z.boolean(),
  maxQueueLength: z.union([z.literal(""), z.coerce.number().int().positive().max(1_000_000)]),
  backupEnabled: z.boolean(),
  autoscaling: z.boolean(),
  gpu: optionalText,
})

type NodeFormValues = z.infer<typeof nodeFormSchema>

const edgeFormSchema = z.object({
  label: z.string().max(60).optional().or(z.literal("")),
  protocol: z.enum(EDGE_PROTOCOLS),
  async: z.boolean(),
})

type EdgeFormValues = z.infer<typeof edgeFormSchema>

const groupFormSchema = z.object({
  label: z.string().trim().min(1, "Give the container a label.").max(60),
  color: colorSchema,
  width: z.coerce.number().int().min(160).max(4000),
  height: z.coerce.number().int().min(160).max(4000),
})

type GroupFormValues = z.infer<typeof groupFormSchema>

function nodeToValues(node: GraphNode): NodeFormValues {
  return {
    label: node.label,
    detail: node.detail ?? "",
    replicas: node.props.replicas,
    technology: node.props.technology ?? "",
    color: node.color ?? "auto",
    region: node.props.region ?? "",
    notes: node.props.notes ?? "",
    stateful: node.props.stateful ?? false,
    authRequired: node.props.authRequired ?? false,
    rateLimited: node.props.rateLimited ?? false,
    hasDeadLetterQueue: node.props.hasDeadLetterQueue ?? false,
    maxQueueLength: node.props.maxQueueLength ?? "",
    backupEnabled: node.props.backupEnabled ?? false,
    autoscaling: node.props.autoscaling ?? false,
    gpu: node.props.gpu ?? "",
  }
}

const AUTH_KINDS: NodeKind[] = ["backend", "api-gateway"]
const RATE_KINDS: NodeKind[] = ["reverse-proxy", "api-gateway", "llm-gateway"]
const BACKUP_KINDS: NodeKind[] = ["database", "vector-db", "object-storage"]
const STATEFUL_KINDS: NodeKind[] = [
  "database",
  "cache",
  "queue",
  "object-storage",
  "vector-db",
]
const AUTOSCALING_KINDS: NodeKind[] = ["backend", "worker", "inference-server"]

function SwitchRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-1">
      <div className="flex flex-col gap-0.5">
        <span className="ui-small text-ink">{label}</span>
        {description ? <span className="caption">{description}</span> : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  )
}

function NodeProperties({ node, readOnly }: { node: GraphNode; readOnly: boolean }) {
  const form = useForm<NodeFormValues>({
    resolver: zodResolver(nodeFormSchema) as Resolver<NodeFormValues>,
    defaultValues: nodeToValues(node),
  })

  useEffect(() => {
    form.reset(nodeToValues(node))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id])

  const entry = CATALOG[node.kind]
  const replicas = node.props.replicas
  const isFlowNode = isFlowNodeKind(node.kind)

  const onSubmit = (data: NodeFormValues) => {
    useGraphStore.getState().updateNode(node.id, {
      label: data.label,
      detail: isFlowNode ? data.detail || null : undefined,
      color: data.color === "auto" ? null : (data.color as ElementColor),
      props: {
        ...node.props,
        replicas: data.replicas,
        technology: data.technology || undefined,
        region: data.region || undefined,
        notes: data.notes || undefined,
        stateful: data.stateful,
        authRequired: data.authRequired,
        rateLimited: data.rateLimited,
        hasDeadLetterQueue: data.hasDeadLetterQueue,
        maxQueueLength:
          data.maxQueueLength === "" ? undefined : Number(data.maxQueueLength),
        backupEnabled: data.backupEnabled,
        autoscaling: data.autoscaling,
        gpu: data.gpu || undefined,
      },
    })
    form.reset(data)
    toast.success("Properties saved")
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="caption">Component</span>
          <span className="ui-small text-ink">{entry.label}</span>
        </div>
        <Badge variant="outline">{entry.label}</Badge>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="label"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Label</FormLabel>
                <FormControl>
                  <Input {...field} disabled={readOnly} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {isFlowNode ? (
            <FormField
              control={form.control}
              name="detail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Detail</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Python API, AES-256-GCM"
                      {...field}
                      disabled={readOnly}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="replicas"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Replicas</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={64}
                      {...field}
                      disabled={readOnly}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="technology"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Technology</FormLabel>
                  <FormControl>
                    <Input placeholder="PostgreSQL" {...field} disabled={readOnly} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="region"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Region</FormLabel>
                  <FormControl>
                    <Input placeholder="eu-west-1" {...field} disabled={readOnly} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Colour</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={readOnly}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="auto">Auto</SelectItem>
                      {ELEMENT_COLORS.map((color) => (
                        <SelectItem key={color} value={color}>
                          {color}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="flex flex-col gap-1 border-t border-rule pt-3">
            {STATEFUL_KINDS.includes(node.kind) ? (
              <FormField
                control={form.control}
                name="stateful"
                render={({ field }) => (
                  <SwitchRow
                    label="Stateful"
                    description="Holds data that must survive a restart."
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={readOnly}
                  />
                )}
              />
            ) : null}

            {AUTH_KINDS.includes(node.kind) ? (
              <FormField
                control={form.control}
                name="authRequired"
                render={({ field }) => (
                  <SwitchRow
                    label="Requires authentication"
                    description="Every request must pass an auth boundary."
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={readOnly}
                  />
                )}
              />
            ) : null}

            {RATE_KINDS.includes(node.kind) ? (
              <FormField
                control={form.control}
                name="rateLimited"
                render={({ field }) => (
                  <SwitchRow
                    label="Rate limited"
                    description="Limits requests per client at the edge."
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={readOnly}
                  />
                )}
              />
            ) : null}

            {BACKUP_KINDS.includes(node.kind) ? (
              <FormField
                control={form.control}
                name="backupEnabled"
                render={({ field }) => (
                  <SwitchRow
                    label="Backups enabled"
                    description="Automated backups are taken and restorable."
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={readOnly}
                  />
                )}
              />
            ) : null}

            {AUTOSCALING_KINDS.includes(node.kind) ? (
              <FormField
                control={form.control}
                name="autoscaling"
                render={({ field }) => (
                  <SwitchRow
                    label="Autoscaling"
                    description="Replicas grow with load."
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={readOnly}
                  />
                )}
              />
            ) : null}

            {node.kind === "queue" ? (
              <>
                <FormField
                  control={form.control}
                  name="hasDeadLetterQueue"
                  render={({ field }) => (
                    <SwitchRow
                      label="Dead-letter queue"
                      description="Failed messages are kept for inspection."
                      checked={field.value}
                      onChange={field.onChange}
                      disabled={readOnly}
                    />
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxQueueLength"
                  render={({ field }) => (
                    <FormItem className="mt-2">
                      <FormLabel>Maximum queue length</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          placeholder="10000"
                          {...field}
                          disabled={readOnly}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            ) : null}

            {node.kind === "inference-server" ? (
              <FormField
                control={form.control}
                name="gpu"
                render={({ field }) => (
                  <FormItem className="mt-2">
                    <FormLabel>GPU</FormLabel>
                    <FormControl>
                      <Input placeholder="A100 80GB" {...field} disabled={readOnly} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
          </div>

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Why this choice, what to revisit later."
                    {...field}
                    disabled={readOnly}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {!readOnly ? (
            <Button type="submit" size="sm" className="mt-1">
              Apply changes
            </Button>
          ) : null}
        </form>
      </Form>

      <div className="border-t border-rule pt-4">
        <p className="caption">
          {replicas > 1
            ? `Shown on the sheet as ×${replicas}.`
            : "A single instance."}{" "}
          {entry.description}
        </p>
      </div>
    </div>
  )
}

function EdgeProperties({ edge, readOnly }: { edge: GraphEdge; readOnly: boolean }) {
  const graph = useGraphStore((state) => state.graph)
  const source = graph.nodes.find((node) => node.id === edge.source)
  const target = graph.nodes.find((node) => node.id === edge.target)

  const form = useForm<EdgeFormValues>({
    resolver: zodResolver(edgeFormSchema) as Resolver<EdgeFormValues>,
    defaultValues: {
      label: edge.label ?? "",
      protocol: edge.protocol,
      async: edge.async,
    },
  })

  useEffect(() => {
    form.reset({
      label: edge.label ?? "",
      protocol: edge.protocol,
      async: edge.async,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edge.id])

  const onSubmit = (data: EdgeFormValues) => {
    useGraphStore.getState().updateEdge(edge.id, {
      protocol: data.protocol,
      async: data.async,
      label: data.label || undefined,
    })
    toast.success("Connection saved")
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex flex-col gap-1">
        <span className="caption">Connection</span>
        <p className="ui-small text-ink">
          {source?.label ?? "Unknown"} to {target?.label ?? "Unknown"}
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="protocol"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Protocol</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={(value) => field.onChange(value as EdgeProtocol)}
                  disabled={readOnly}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {EDGE_PROTOCOLS.map((protocol) => (
                      <SelectItem key={protocol} value={protocol}>
                        {protocol}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="async"
            render={({ field }) => (
              <SwitchRow
                label="Asynchronous"
                description="Drawn with a dashed line; the caller does not wait."
                checked={field.value}
                onChange={field.onChange}
                disabled={readOnly}
              />
            )}
          />

          <FormField
            control={form.control}
            name="label"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Label</FormLabel>
                <FormControl>
                  <Input placeholder="Optional" {...field} disabled={readOnly} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {!readOnly ? (
            <Button type="submit" size="sm">
              Apply changes
            </Button>
          ) : null}
        </form>
      </Form>
    </div>
  )
}

function GroupProperties({ group, readOnly }: { group: GraphGroup; readOnly: boolean }) {
  const form = useForm<GroupFormValues>({
    resolver: zodResolver(groupFormSchema) as Resolver<GroupFormValues>,
    defaultValues: {
      label: group.label,
      color: group.color ?? "auto",
      width: group.size.width,
      height: group.size.height,
    },
  })

  useEffect(() => {
    form.reset({
      label: group.label,
      color: group.color ?? "auto",
      width: group.size.width,
      height: group.size.height,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group.id])

  const onSubmit = (data: GroupFormValues) => {
    useGraphStore.getState().updateGroup(group.id, {
      label: data.label,
      color: data.color === "auto" ? null : (data.color as ElementColor),
      size: {
        width: snap(data.width),
        height: snap(data.height),
      },
    })
    toast.success("Container saved")
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="caption">Container</span>
          <span className="ui-small text-ink">{GROUP_CATALOG[group.type].label}</span>
        </div>
        <Badge variant="outline">{GROUP_CATALOG[group.type].label}</Badge>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="label"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Label</FormLabel>
                <FormControl>
                  <Input {...field} disabled={readOnly} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="color"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Colour</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={readOnly}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="auto">Auto</SelectItem>
                    {ELEMENT_COLORS.map((color) => (
                      <SelectItem key={color} value={color}>
                        {color}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="width"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Width</FormLabel>
                  <FormControl>
                    <Input type="number" step={16} {...field} disabled={readOnly} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="height"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Height</FormLabel>
                  <FormControl>
                    <Input type="number" step={16} {...field} disabled={readOnly} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          {!readOnly ? (
            <Button type="submit" size="sm">
              Apply changes
            </Button>
          ) : null}
        </form>
      </Form>
    </div>
  )
}

function AnnotationProperties({
  annotation,
  readOnly,
}: {
  annotation: GraphAnnotation
  readOnly: boolean
}) {
  const [text, setText] = useState(annotation.text ?? "")
  const [color, setColor] = useState<ElementColor | "auto">(
    annotation.color ?? "auto",
  )
  const [width, setWidth] = useState(annotation.size.width)
  const [height, setHeight] = useState(annotation.size.height)
  const [src, setSrc] = useState(annotation.src ?? "")
  const [device, setDevice] = useState<AnnotationDevice>(
    annotation.device ?? "browser",
  )
  const [strokeStyle, setStrokeStyle] = useState<"solid" | "dashed" | "dotted">(
    annotation.strokeStyle ?? "solid",
  )
  const [fontSize, setFontSize] = useState(annotation.fontSize ?? 16)

  const supportsText = [
    "text",
    "section",
    "comment",
    "code",
    "icon",
    "table",
    "rectangle",
    "ellipse",
    "diamond",
    "cylinder",
    "hexagon",
    "document",
    "parallelogram",
  ].includes(annotation.kind)
  const supportsStroke = [
    "line",
    "arrow",
    "freehand",
    "section",
    "rectangle",
    "ellipse",
    "diamond",
    "cylinder",
    "hexagon",
    "document",
    "parallelogram",
  ].includes(annotation.kind)

  const apply = () => {
    useGraphStore.getState().updateAnnotation(annotation.id, {
      text: text || undefined,
      color: color === "auto" ? undefined : color,
      size: { width: snap(Math.max(16, width)), height: snap(Math.max(16, height)) },
      src: annotation.kind === "image" ? src || undefined : annotation.src,
      device: annotation.kind === "device" ? device : annotation.device,
      strokeStyle: supportsStroke ? strokeStyle : annotation.strokeStyle,
      fontSize: annotation.kind === "text" ? fontSize : annotation.fontSize,
    })
    toast.success("Drawing saved")
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="caption">Drawing</span>
          <span className="ui-small text-ink capitalize">{annotation.kind}</span>
        </div>
        <Badge variant="outline" className="capitalize">
          {annotation.kind}
        </Badge>
      </div>

      {supportsText ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="annotation-text" className="ui-small text-ink">
            {annotation.kind === "comment"
              ? "Comment"
              : annotation.kind === "section"
                ? "Label"
                : annotation.kind === "code"
                  ? "Code"
                  : "Text"}
          </label>
          <Textarea
            id="annotation-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={annotation.kind === "code" ? 8 : 3}
            disabled={readOnly}
            placeholder={
              annotation.kind === "code" ? "// code" : "Type a label or note"
            }
          />
        </div>
      ) : null}

      {annotation.kind === "image" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="annotation-src" className="ui-small text-ink">
            Image URL
          </label>
          <Input
            id="annotation-src"
            value={src}
            onChange={(event) => setSrc(event.target.value)}
            disabled={readOnly}
            placeholder="https://… or data URL"
          />
        </div>
      ) : null}

      {annotation.kind === "device" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="annotation-device" className="ui-small text-ink">
            Device
          </label>
          <Select
            value={device}
            onValueChange={(value) => setDevice(value as AnnotationDevice)}
            disabled={readOnly}
          >
            <SelectTrigger id="annotation-device" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="browser">Browser</SelectItem>
              <SelectItem value="phone">Phone</SelectItem>
              <SelectItem value="tablet">Tablet</SelectItem>
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="annotation-width" className="ui-small text-ink">
            Width
          </label>
          <Input
            id="annotation-width"
            type="number"
            step={16}
            min={16}
            value={width}
            onChange={(event) => setWidth(Number(event.target.value) || 16)}
            disabled={readOnly}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="annotation-height" className="ui-small text-ink">
            Height
          </label>
          <Input
            id="annotation-height"
            type="number"
            step={16}
            min={16}
            value={height}
            onChange={(event) => setHeight(Number(event.target.value) || 16)}
            disabled={readOnly}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="annotation-color" className="ui-small text-ink">
            Colour
          </label>
          <Select
            value={color}
            onValueChange={(value) => setColor(value as ElementColor | "auto")}
            disabled={readOnly}
          >
            <SelectTrigger id="annotation-color" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">White</SelectItem>
              {ELEMENT_COLORS.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {supportsStroke ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="annotation-stroke" className="ui-small text-ink">
              Line style
            </label>
            <Select
              value={strokeStyle}
              onValueChange={(value) =>
                setStrokeStyle(value as "solid" | "dashed" | "dotted")
              }
              disabled={readOnly}
            >
              <SelectTrigger id="annotation-stroke" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="solid">Solid</SelectItem>
                <SelectItem value="dashed">Dashed</SelectItem>
                <SelectItem value="dotted">Dotted</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      {annotation.kind === "text" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="annotation-font" className="ui-small text-ink">
            Font size
          </label>
          <Input
            id="annotation-font"
            type="number"
            min={8}
            max={120}
            value={fontSize}
            onChange={(event) => setFontSize(Number(event.target.value) || 16)}
            disabled={readOnly}
          />
        </div>
      ) : null}

      {!readOnly ? (
        <Button type="button" size="sm" onClick={apply} className="mt-1">
          Apply changes
        </Button>
      ) : null}
    </div>
  )
}

export function PropertiesPanel({ readOnly = false }: { readOnly?: boolean }) {
  const selection = useGraphStore((state) => state.selection)
  const graph = useGraphStore((state) => state.graph)

  if (!selection) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <p className="ui-small text-ink">Nothing selected</p>
        <p className="caption max-w-[28ch]">
          Select a component, boundary or connection to edit its properties.
        </p>
      </div>
    )
  }

  if (selection.type === "node") {
    const node = graph.nodes.find((candidate) => candidate.id === selection.id)
    if (node) return <NodeProperties node={node} readOnly={readOnly} />
  }

  if (selection.type === "edge") {
    const edge = graph.edges.find((candidate) => candidate.id === selection.id)
    if (edge) return <EdgeProperties edge={edge} readOnly={readOnly} />
  }

  if (selection.type === "group") {
    const group = graph.groups.find((candidate) => candidate.id === selection.id)
    if (group) return <GroupProperties group={group} readOnly={readOnly} />
  }

  if (selection.type === "annotation") {
    const annotation = (graph.annotations ?? []).find(
      (candidate) => candidate.id === selection.id,
    )
    if (annotation) {
      return (
        <AnnotationProperties
          key={annotation.id}
          annotation={annotation}
          readOnly={readOnly}
        />
      )
    }
  }

  return (
    <div className="flex h-full items-center justify-center p-6">
      <p className="caption">Nothing selected</p>
    </div>
  )
}
