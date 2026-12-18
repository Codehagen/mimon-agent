import { spawn } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { createCanvas } from "@napi-rs/canvas"
import { type Color, createTestApp } from "tui"
import { parseWebsite, suggestedDay } from "../src/plan.ts"
import { createShow } from "../src/show/app.ts"
import { GLOBE_SECONDS } from "../src/show/globe.ts"
import { NIGHT_SECONDS } from "../src/show/night.ts"

// Draws the show without a terminal. Stills: node scripts/film.ts still acme.com 3 9 14 27
// Film for review: node scripts/film.ts film acme.com
const [mode = "still", site = "acme.com", ...rest] = process.argv.slice(2)
const columns = Number(process.env.COLUMNS_WIDE ?? 150)
const rows = Number(process.env.ROWS_HIGH ?? 42)
const CELL = { w: 12, h: 24 }
const FPS = 30
mkdirSync("out", { recursive: true })

const app = createTestApp({
  columns, rows, colors: "truecolor",
  ...createShow({ plan: { website: parseWebsite(site), date: suggestedDay(), budgetUsd: 5000 }, ask: mode === "ask", still: false, onDone: () => {} }),
})
const canvas = createCanvas(columns * CELL.w, rows * CELL.h)
const g = canvas.getContext("2d")
const css = (c: Color, other: string) => (c === null || c === undefined || c === "default" ? other : typeof c === "number" ? `#${c.toString(16).padStart(6, "0")}` : String(c))

function draw() {
  g.fillStyle = "#0b100c"
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.textBaseline = "middle"
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const c = app.cell(x, y)
      let fg = css(c.fg, "#f6f4ee")
      let bg = css(c.bg, "#0b100c")
      if (c.inverse) [fg, bg] = [bg, fg]
      const px = x * CELL.w
      const py = y * CELL.h
      g.fillStyle = bg
      g.fillRect(px, py, CELL.w, CELL.h)
      g.fillStyle = fg
      if (c.text === "▀") g.fillRect(px, py, CELL.w, CELL.h / 2)
      else if (c.text === "▄") g.fillRect(px, py + CELL.h / 2, CELL.w, CELL.h / 2)
      else if (c.text === "█") g.fillRect(px, py, CELL.w, CELL.h)
      else if (c.text.trim()) {
        g.font = `${c.bold ? "bold " : ""}19px Menlo`
        g.fillText(c.text, px, py + CELL.h / 2 + 1)
      }
    }
  }
}

if (mode === "film") {
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${canvas.width}x${canvas.height}`, "-r", String(FPS), "-i", "-", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "out/show.mp4"], { stdio: ["pipe", "inherit", "inherit"] })
  for (let i = 0; i < FPS * (GLOBE_SECONDS + NIGHT_SECONDS + 3); i++) {
    draw()
    const image = Buffer.from(g.getImageData(0, 0, canvas.width, canvas.height).data.buffer)
    if (!ff.stdin.write(image)) await new Promise((done) => ff.stdin.once("drain", done))
    app.advance(1000 / FPS)
  }
  ff.stdin.end()
  await new Promise((done) => ff.on("close", done))
} else {
  let now = 0
  for (const at of rest.length ? rest.map(Number) : [0]) {
    app.advance((at - now) * 1000)
    now = at
    draw()
    writeFileSync(`out/${mode}-${at}.png`, canvas.toBuffer("image/png"))
  }
}
process.exit(0)
