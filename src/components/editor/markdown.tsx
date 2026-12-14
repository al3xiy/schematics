"use client"

import type { ReactNode } from "react"

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let index = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const value = match[0]
    if (value.startsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b-${index}`}>{value.slice(2, -2)}</strong>)
    } else {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${index}`}
          className="border border-rule bg-muted px-1 text-[12px]"
        >
          {value.slice(1, -1)}
        </code>,
      )
    }
    lastIndex = match.index + value.length
    index += 1
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

/**
 * A deliberately small markdown renderer for streamed model output.
 * Supports headings, paragraphs, bullets, numbered lists, bold and inline code.
 */
export function Markdown({ text }: { text: string }) {
  if (!text.trim()) return null

  const lines = text.split("\n")
  const blocks: ReactNode[] = []
  let paragraph: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    const content = paragraph.join(" ")
    blocks.push(
      <p key={`p-${blocks.length}`}>{inline(content, `p-${blocks.length}`)}</p>,
    )
    paragraph = []
  }

  const flushList = () => {
    if (!list) return
    const Tag = list.ordered ? "ol" : "ul"
    blocks.push(
      <Tag key={`l-${blocks.length}`} className={list.ordered ? "list-decimal" : undefined}>
        {list.items.map((item, index) => (
          <li key={`li-${blocks.length}-${index}`}>
            {inline(item, `li-${blocks.length}-${index}`)}
          </li>
        ))}
      </Tag>,
    )
    list = null
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    if (!line.trim()) {
      flushParagraph()
      flushList()
      continue
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/)
    if (heading) {
      flushParagraph()
      flushList()
      const level = heading[1].length
      const content = heading[2]
      const key = `h-${blocks.length}`
      if (level === 1) blocks.push(<h1 key={key}>{inline(content, key)}</h1>)
      else if (level === 2) blocks.push(<h2 key={key}>{inline(content, key)}</h2>)
      else blocks.push(<h3 key={key}>{inline(content, key)}</h3>)
      continue
    }

    const bullet = line.match(/^[-*]\s+(.*)$/)
    if (bullet) {
      flushParagraph()
      if (!list || list.ordered) {
        flushList()
        list = { ordered: false, items: [] }
      }
      list.items.push(bullet[1])
      continue
    }

    const ordered = line.match(/^\d+[.)]\s+(.*)$/)
    if (ordered) {
      flushParagraph()
      if (!list || !list.ordered) {
        flushList()
        list = { ordered: true, items: [] }
      }
      list.items.push(ordered[1])
      continue
    }

    flushList()
    paragraph.push(line.trim())
  }

  flushParagraph()
  flushList()

  return <div className="prose-quiet">{blocks}</div>
}
