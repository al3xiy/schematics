"use client"

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "Jost, sans-serif",
          margin: 0,
          padding: "96px 24px",
          background: "#ffffff",
          color: "#1c2430",
        }}
      >
        <h1 style={{ fontWeight: 300 }}>Schematics could not load.</h1>
        <p style={{ color: "#55606e", maxWidth: 480 }}>
          The app stopped before it could render. Try again.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            marginTop: 16,
            padding: "8px 16px",
            background: "#0e5a6b",
            color: "#ffffff",
            border: 0,
            borderRadius: 2,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  )
}
