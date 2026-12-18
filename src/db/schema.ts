import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import type { Graph } from "@/lib/graph/schema"

export const designs = pgTable(
  "designs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    scaleTier: text("scale_tier").notNull().default("prototype"),
    graph: jsonb("graph").$type<Graph>().notNull(),
    schemaVersion: integer("schema_version").notNull().default(1),
    isPublic: boolean("is_public").notNull().default(false),
    revision: integer("revision").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("designs_owner_updated_idx").on(t.ownerId, t.updatedAt)],
)

export const designVersions = pgTable(
  "design_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    designId: uuid("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull(),
    graph: jsonb("graph").$type<Graph>().notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("design_versions_design_created_idx").on(t.designId, t.createdAt)],
)

export const aiUsage = pgTable(
  "ai_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    day: text("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [uniqueIndex("ai_usage_user_day_idx").on(t.userId, t.day)],
)

/**
 * Caches the last review explanation for a design and graph content hash so
 * the PDF can include "Analysis" without spending another model call.
 */
export const aiAnalyses = pgTable(
  "ai_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    designId: uuid("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    graphHash: text("graph_hash").notNull(),
    markdown: text("markdown").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ai_analyses_design_hash_idx").on(t.designId, t.graphHash)],
)

export interface StylePalette {
  background: string
  surface: string
  ink: string
  accent: string
  node: string
  edge: string
}

export interface StyleTypography {
  fontFamily: string
  fontWeight: number
}

export interface StyleDefaults {
  nodeRadius: number
  strokeWidth: number
  styleMode: "plain" | "shadow" | "outline"
}

export const customStyles = pgTable(
  "custom_styles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    name: text("name").notNull(),
    palette: jsonb("palette").$type<StylePalette>().notNull(),
    typography: jsonb("typography").$type<StyleTypography>().notNull(),
    defaults: jsonb("defaults").$type<StyleDefaults>().notNull(),
    sourceName: text("source_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("custom_styles_owner_updated_idx").on(t.ownerId, t.updatedAt)],
)

export type DesignRow = typeof designs.$inferSelect
export type DesignVersionRow = typeof designVersions.$inferSelect
export type CustomStyleRow = typeof customStyles.$inferSelect
