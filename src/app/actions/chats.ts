"use server"

import { and, asc, desc, eq } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { chatMessages, designChats, designs } from "@/db/schema"
import { getSessionUser } from "@/lib/auth/server"

const designIdSchema = z.object({ designId: z.string().uuid() })

const chatIdSchema = z.object({
  designId: z.string().uuid(),
  chatId: z.string().uuid(),
})

const createChatSchema = z.object({
  designId: z.string().uuid(),
  title: z.string().trim().max(80).optional(),
})

const appendMessageSchema = z.object({
  designId: z.string().uuid(),
  chatId: z.string().uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(20_000),
  detail: z.string().max(4000).optional(),
  kind: z.enum(["created", "updated", "error"]).optional(),
})

const renameChatSchema = z.object({
  designId: z.string().uuid(),
  chatId: z.string().uuid(),
  title: z.string().trim().min(1).max(80),
})

export interface ChatThreadSummary {
  id: string
  title: string
  updatedAt: string
  messageCount?: number
}

export interface StoredChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  detail?: string
  kind?: "created" | "updated" | "error"
}

export interface ChatThreadDetail extends ChatThreadSummary {
  messages: StoredChatMessage[]
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

async function ownedDesign(designId: string, ownerId: string) {
  const [design] = await db
    .select({ id: designs.id })
    .from(designs)
    .where(and(eq(designs.id, designId), eq(designs.ownerId, ownerId)))
    .limit(1)
  return design ?? null
}

async function ownedChat(designId: string, chatId: string, ownerId: string) {
  const [chat] = await db
    .select()
    .from(designChats)
    .where(
      and(
        eq(designChats.id, chatId),
        eq(designChats.designId, designId),
        eq(designChats.ownerId, ownerId),
      ),
    )
    .limit(1)
  return chat ?? null
}

export async function listDesignChats(input: {
  designId: string
}): Promise<ActionResult<ChatThreadSummary[]>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to load chat history." }
  const parsed = designIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid design." }

  const design = await ownedDesign(parsed.data.designId, user.id)
  if (!design) return { ok: false, error: "Design not found." }

  try {
    const chats = await db
      .select({
        id: designChats.id,
        title: designChats.title,
        updatedAt: designChats.updatedAt,
      })
      .from(designChats)
      .where(
        and(
          eq(designChats.designId, design.id),
          eq(designChats.ownerId, user.id),
        ),
      )
      .orderBy(desc(designChats.updatedAt))

    return {
      ok: true,
      data: chats.map((chat) => ({
        id: chat.id,
        title: chat.title,
        updatedAt: chat.updatedAt.toISOString(),
      })),
    }
  } catch {
    return { ok: false, error: "Couldn't load chat history. Try again." }
  }
}

export async function createDesignChat(input: {
  designId: string
  title?: string
}): Promise<ActionResult<ChatThreadSummary>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to save chat history." }
  const parsed = createChatSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid chat." }

  const design = await ownedDesign(parsed.data.designId, user.id)
  if (!design) return { ok: false, error: "Design not found." }

  try {
    const [created] = await db
      .insert(designChats)
      .values({
        designId: design.id,
        ownerId: user.id,
        title: (parsed.data.title?.trim() || "New chat").slice(0, 80),
      })
      .returning({
        id: designChats.id,
        title: designChats.title,
        updatedAt: designChats.updatedAt,
      })
    return {
      ok: true,
      data: {
        id: created.id,
        title: created.title,
        updatedAt: created.updatedAt.toISOString(),
      },
    }
  } catch {
    return { ok: false, error: "Couldn't start a new chat. Try again." }
  }
}

export async function getDesignChat(input: {
  designId: string
  chatId: string
}): Promise<ActionResult<ChatThreadDetail>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to load chat history." }
  const parsed = chatIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid chat." }

  try {
    const chat = await ownedChat(parsed.data.designId, parsed.data.chatId, user.id)
    if (!chat) return { ok: false, error: "Chat not found." }

    const messages = await db
      .select({
        id: chatMessages.id,
        role: chatMessages.role,
        content: chatMessages.content,
        detail: chatMessages.detail,
        kind: chatMessages.kind,
      })
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.chatId, chat.id),
          eq(chatMessages.ownerId, user.id),
        ),
      )
      .orderBy(asc(chatMessages.createdAt))

    return {
      ok: true,
      data: {
        id: chat.id,
        title: chat.title,
        updatedAt: chat.updatedAt.toISOString(),
        messages: messages.map((message) => ({
          id: message.id,
          role: message.role === "assistant" ? "assistant" : "user",
          content: message.content,
          ...(message.detail ? { detail: message.detail } : {}),
          ...(message.kind === "created" ||
          message.kind === "updated" ||
          message.kind === "error"
            ? { kind: message.kind }
            : {}),
        })),
      },
    }
  } catch {
    return { ok: false, error: "Couldn't load this chat. Try again." }
  }
}

export async function appendChatMessage(input: {
  designId: string
  chatId: string
  role: "user" | "assistant"
  content: string
  detail?: string
  kind?: "created" | "updated" | "error"
}): Promise<ActionResult<{ message: StoredChatMessage }>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to save chat history." }
  const parsed = appendMessageSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid message." }

  try {
    const chat = await ownedChat(parsed.data.designId, parsed.data.chatId, user.id)
    if (!chat) return { ok: false, error: "Chat not found." }

    const [created] = await db
      .insert(chatMessages)
      .values({
        chatId: chat.id,
        ownerId: user.id,
        role: parsed.data.role,
        content: parsed.data.content,
        detail: parsed.data.detail,
        kind: parsed.data.kind,
      })
      .returning({
        id: chatMessages.id,
        role: chatMessages.role,
        content: chatMessages.content,
        detail: chatMessages.detail,
        kind: chatMessages.kind,
      })

    await db
      .update(designChats)
      .set({ updatedAt: new Date() })
      .where(eq(designChats.id, chat.id))

    return {
      ok: true,
      data: {
        message: {
          id: created.id,
          role: created.role === "assistant" ? "assistant" : "user",
          content: created.content,
          ...(created.detail ? { detail: created.detail } : {}),
          ...(created.kind === "created" ||
          created.kind === "updated" ||
          created.kind === "error"
            ? { kind: created.kind }
            : {}),
        },
      },
    }
  } catch {
    return { ok: false, error: "Couldn't save the message. Try again." }
  }
}

export async function renameDesignChat(input: {
  designId: string
  chatId: string
  title: string
}): Promise<ActionResult<{ title: string }>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to save chat history." }
  const parsed = renameChatSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid chat title." }

  try {
    const chat = await ownedChat(parsed.data.designId, parsed.data.chatId, user.id)
    if (!chat) return { ok: false, error: "Chat not found." }
    await db
      .update(designChats)
      .set({ title: parsed.data.title, updatedAt: new Date() })
      .where(eq(designChats.id, chat.id))
    return { ok: true, data: { title: parsed.data.title } }
  } catch {
    return { ok: false, error: "Couldn't rename the chat. Try again." }
  }
}

const importChatsSchema = z.object({
  designId: z.string().uuid(),
  chats: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(80),
        messages: z
          .array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string().trim().min(1).max(20_000),
              detail: z.string().max(4000).optional(),
              kind: z.enum(["created", "updated", "error"]).optional(),
            }),
          )
          .max(200),
      }),
    )
    .max(50),
})

/** Moves chats created on an unsaved new file into the database after first save. */
export async function importDesignChats(input: {
  designId: string
  chats: z.infer<typeof importChatsSchema>["chats"]
}): Promise<ActionResult<{ imported: number }>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to save chat history." }
  const parsed = importChatsSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid chat history." }

  const design = await ownedDesign(parsed.data.designId, user.id)
  if (!design) return { ok: false, error: "Design not found." }

  let imported = 0
  try {
    for (const chat of parsed.data.chats) {
      if (chat.messages.length === 0) continue
      const [created] = await db
        .insert(designChats)
        .values({
          designId: design.id,
          ownerId: user.id,
          title: chat.title.slice(0, 80),
        })
        .returning({ id: designChats.id })
      await db.insert(chatMessages).values(
        chat.messages.map((message) => ({
          chatId: created.id,
          ownerId: user.id,
          role: message.role,
          content: message.content,
          detail: message.detail,
          kind: message.kind,
        })),
      )
      imported += 1
    }
    return { ok: true, data: { imported } }
  } catch {
    return { ok: false, error: "Couldn't save chat history." }
  }
}
