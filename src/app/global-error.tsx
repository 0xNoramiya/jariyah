"use client";

// The last resort, when the layout itself fails: no fonts, styles or translations can be assumed.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#F7F3EA", color: "#1F2A2E", fontFamily: "system-ui, sans-serif", margin: 0 }}>
        <main style={{ alignItems: "center", display: "flex", flexDirection: "column", gap: 24, justifyContent: "center", minHeight: "100dvh", padding: 24, textAlign: "center" }}>
          <p style={{ fontSize: 20, margin: 0, maxWidth: 320 }}>Something went wrong. Please try again.</p>
          <button
            onClick={reset}
            style={{ background: "#1F2A2E", border: 0, borderRadius: 999, color: "#F7F3EA", fontSize: 16, minHeight: 48, padding: "0 24px" }}
            type="button"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
