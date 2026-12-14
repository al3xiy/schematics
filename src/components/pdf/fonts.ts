import { readFileSync } from "node:fs"
import path from "node:path"

import { Font } from "@react-pdf/renderer"

let registered = false

/**
 * The PDF needs static WOFF files; react-pdf cannot read the variable WOFF2
 * files or the next/font output. Read them once per server process.
 */
export function registerPdfFonts() {
  if (registered) return

  const load = (file: string) => {
    const buffer = readFileSync(path.join(process.cwd(), "public", "fonts", file))
    return `data:font/woff;base64,${buffer.toString("base64")}`
  }

  Font.register({
    family: "Jost",
    fonts: [
      { src: load("jost-300.woff"), fontWeight: 300 },
      { src: load("jost-400.woff"), fontWeight: 400 },
    ],
  })

  Font.registerHyphenationCallback((word) => [word])
  registered = true
}
