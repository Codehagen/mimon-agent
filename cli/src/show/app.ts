import { type AppOptions, center, drawBox, drawShader, type Frame, Input, type Key, matchesShortcut, paint, type Rect, text, truncate, widthOf } from "tui"
import { addDays, BUDGETS, compact, estimate, hostOf, isoDay, longDay, parseWebsite, type Plan, usd } from "../plan.ts"
import { BRAND, CREAM, GRASS, hex, INK, LEAF } from "./colors.ts"
import { drawGlobe, GLOBE_SECONDS, landed } from "./globe.ts"
import { type Burst, burstsFor, drawNight, FIRST_POST, LAUNCH, minuteAt, NIGHT_SECONDS } from "./night.ts"
import { begin, chance, inkOf, measure, mix, present, veil } from "./pixels.ts"

// The whole show: three answers, the briefs go out (globe), launch day (fireworks), what it adds up to.
// The show moves because it's a first-time moment. Everything a key does lands on the next frame.

export const MIN_COLUMNS = 60
export const MIN_ROWS = 20
const FEED = 36
const QUIET = "#8b9488"

export interface ShowOptions {
  plan: Plan
  /** Starts at the three questions instead of the show. */
  ask: boolean
  /** Reduced motion: straight from the answers to the result. */
  still: boolean
  onDone: (plan: Plan, open: boolean) => void
}

type Step = "website" | "day" | "budget"
const STEPS: Step[] = ["website", "day", "budget"]

export function createShow(options: ShowOptions): Pick<AppOptions, "view" | "keys"> {
  const plan = { ...options.plan }
  const today = isoDay(new Date())
  let scene: "ask" | "play" | "result" = options.ask ? "ask" : options.still ? "result" : "play"
  let step: Step = "website"
  let typed = plan.website ? hostOf(plan.website) : ""
  let problem = ""
  let started = -1
  let bursts: Burst[] = []
  let posts = 0

  function play() {
    scene = options.still ? "result" : "play"
    started = -1
  }

  function back() {
    const at = STEPS.indexOf(step)
    if (at === 0) options.onDone(plan, false)
    else step = STEPS[at - 1]!
  }

  function submitWebsite(value: string) {
    try {
      plan.website = parseWebsite(value)
      problem = ""
      step = "day"
    } catch (error) {
      problem = (error as Error).message
    }
  }

  function keys(key: Key): boolean {
    if (key.event === "release") return false
    if (matchesShortcut(key, "ctrl+c")) return options.onDone(plan, false), true
    if (scene === "ask") {
      if (key.name === "escape" || matchesShortcut(key, "shift+tab")) return back(), true
      if (step === "website") return false
      if (key.name === "enter" || key.name === "tab") {
        if (step === "day") step = "budget"
        else play()
        return true
      }
      const move = { left: -1, right: 1, up: 7, down: -7 }[key.name as string]
      if (move === undefined) return false
      if (step === "day") {
        const next = addDays(plan.date, move)
        if (next >= today) plan.date = next
      } else {
        const up = move > 0
        plan.budgetUsd = (up ? BUDGETS.find((b) => b > plan.budgetUsd) : BUDGETS.findLast((b) => b < plan.budgetUsd)) ?? plan.budgetUsd
      }
      return true
    }
    if (matchesShortcut(key, "q") || key.name === "escape") return options.onDone(plan, false), true
    if (scene === "play") {
      if (key.name === "enter" || matchesShortcut(key, "space")) return (scene = "result"), true
      return false
    }
    if (key.name === "enter") return options.onDone(plan, true), true
    if (matchesShortcut(key, "r")) return (scene = "play"), (started = -1), true
    if (matchesShortcut(key, "e")) return (scene = "ask"), (step = "website"), (typed = hostOf(plan.website)), true
    return false
  }

  function bar(frame: Frame, y: number, left: string, right: string, strong = false) {
    const bg = hex(INK)
    paint(frame, { x: 0, y, columns: frame.rect.columns, rows: 1 }, { bg })
    const room = frame.rect.columns - widthOf(right) - 4
    text(frame, 2, y, truncate(left, room), { fg: strong ? hex(BRAND) : hex(CREAM), bg, bold: strong })
    text(frame, frame.rect.columns - widthOf(right) - 2, y, right, { fg: QUIET, bg })
  }

  function panel(frame: Frame, columns: number, rows: number): Rect {
    const rect = center(frame.rect, columns, rows)
    paint(frame, rect, { bg: hex(INK) })
    drawBox(frame.cells, rect, { border: "rounded", style: frame.styles.style({ fg: "#3a4a35", bg: hex(INK) }) })
    return { x: rect.x + 3, y: rect.y + 1, columns: rect.columns - 6, rows: rect.rows - 2 }
  }

  function ask(frame: Frame, picture: Rect) {
    drawNight(-1, "", [])
    present(frame, picture)
    const bg = hex(INK)
    const r = panel(frame, 56, 15)
    text(frame, r.x, r.y, "See your launch day on X", { fg: hex(BRAND), bg, bold: true })
    const rows: [Step, string, string][] = [
      ["website", "Website", typed],
      ["day", "Launch day", longDay(plan.date)],
      ["budget", "Budget", usd(plan.budgetUsd)],
    ]
    rows.forEach(([id, label, value], i) => {
      const y = r.y + 2 + i * 2
      const on = id === step
      text(frame, r.x, y, on ? "›" : " ", { fg: hex(BRAND), bg })
      text(frame, r.x + 2, y, label, { fg: on ? hex(CREAM) : QUIET, bg })
      if (on && id === "website") {
        Input.Root(
          frame,
          { id: "website", label: "Website", value: typed, placeholder: "acme.com", maxLength: 300, autoFocus: true, onValueChange: (v) => ((typed = v), (problem = "")), onSubmit: submitWebsite },
          (root) => Input.Field(root, { x: r.x + 14, y, columns: r.columns - 14, rows: 1 }),
        )
      } else {
        text(frame, r.x + 14, y, truncate(on ? `‹ ${value} ›` : value, r.columns - 14), { fg: on ? hex(BRAND) : hex(CREAM), bg, bold: on })
      }
    })
    const e = estimate(plan.budgetUsd)
    if (problem) text(frame, r.x + 2, r.y + 8, problem, { fg: "#ff9b8a", bg })
    else text(frame, r.x + 2, r.y + 8, `Roughly ${e.postsLow}–${e.postsHigh} posts, ${compact(e.viewsLow)}–${compact(e.viewsHigh)} views`, { fg: QUIET, bg })
    const help = step === "website" ? "enter next · esc quit" : step === "day" ? "←→ day · ↑↓ week · enter next · esc back" : "←→ amount · enter watch the day · esc back"
    text(frame, r.x + 2, r.y + 11, help, { fg: QUIET, bg })
  }

  /** Who has posted so far. Their words aren't made up here: nobody has written them yet. */
  function feed(frame: Frame, rect: Rect, t: number) {
    const bg = hex(INK)
    paint(frame, rect, { bg })
    text(frame, rect.x + 2, rect.y + 1, "Quotes of your launch post", { fg: hex(CREAM), bg, bold: true })
    const out = bursts.filter((b) => t >= b.at).length
    const fits = Math.floor((rect.rows - 6) / 3)
    for (let row = 0; row < Math.min(out, fits); row++) {
      const i = out - 1 - row
      const y = rect.y + 3 + row * 3
      text(frame, rect.x + 2, y, "●", { fg: hex(bursts[i]!.color), bg })
      text(frame, rect.x + 4, y, `Creator ${String(i + 1).padStart(2, "0")}`, { fg: row === 0 ? hex(CREAM) : "#b9c0b5", bg })
      text(frame, rect.x + rect.columns - 7, y, clock(bursts[i]!.at), { fg: QUIET, bg })
      const ink = { fg: row === 0 ? hex(LEAF) : ("#26351f" as const), bg }
      text(frame, rect.x + 4, y + 1, "▬".repeat(10 + Math.floor(chance(i, 40) * (rect.columns - 18))), ink)
    }
    text(frame, rect.x + 2, rect.y + rect.rows - 2, "Their own words go here.", { fg: QUIET, bg })
  }

  function clock(t: number) {
    const minutes = minuteAt(t)
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
  }

  function movie(frame: Frame, picture: Rect) {
    if (started < 0) started = frame.time
    const t = (frame.time - started) / 1000
    const launch = t - GLOBE_SECONDS
    if (launch >= NIGHT_SECONDS) {
      scene = "result"
      return result(frame, picture)
    }
    frame.animate()
    const host = hostOf(plan.website)
    const title = `${host} · ${longDay(plan.date)}`
    if (launch < 0) {
      begin(picture)
      drawGlobe(t)
      present(frame, picture)
      bar(frame, 0, "mimon", "simulation", true)
      const last = frame.rect.rows - 1
      bar(frame, last - 1, "Before launch day. Every Creator gets your brief.", `${landed(t)} briefs out`)
      bar(frame, last, title, "space skip · q quit")
      return
    }
    const wide = frame.rect.columns >= 100
    const room = wide ? picture.columns - FEED : picture.columns
    begin(picture)
    drawNight(launch, host, bursts, room)
    present(frame, picture)
    // The list comes with the first quote, over the sky, so the picture never moves to make room.
    if (wide && launch >= FIRST_POST) feed(frame, { x: room, y: picture.y, columns: FEED, rows: picture.rows }, launch)
    const out = bursts.filter((b) => launch >= b.at).length
    const count = Math.round((out / bursts.length) * posts)
    bar(frame, 0, "mimon", "simulation", true)
    const last = frame.rect.rows - 1
    const line =
      launch < LAUNCH ? "Launch day." : launch < FIRST_POST ? "Your launch post is out." : "Creators quote it in their own words, all in the same window."
    bar(frame, last - 1, `${clock(launch)}  ${line}`, `${count} ${count === 1 ? "post" : "posts"}`)
    bar(frame, last, title, "space skip · q quit")
  }

  function result(frame: Frame, picture: Rect) {
    begin(picture)
    drawNight(-1, "", [])
    veil(INK, 0.35)
    present(frame, picture)
    const bg = hex(INK)
    const e = estimate(plan.budgetUsd)
    const tall = frame.rect.rows >= 26
    const r = panel(frame, Math.min(72, frame.rect.columns - 2), tall ? 21 : 17)
    text(frame, r.x, r.y, truncate(hostOf(plan.website), r.columns - 24), { fg: hex(CREAM), bg, bold: true })
    const when = `${longDay(plan.date)} · ${usd(plan.budgetUsd)}`
    text(frame, r.x + r.columns - widthOf(when), r.y, when, { fg: QUIET, bg })

    // The number to screenshot, drawn large.
    const views = `${compact(e.viewsLow)}-${compact(e.viewsHigh)}`
    const ink = new Map(inkOf(views).map((p) => [p.y * 1000 + p.x, p.cover]))
    const size = measure(views) * 2 <= r.columns && tall ? 2 : 1
    const rows = size === 2 ? 12 : 7
    drawShader(frame, { x: r.x, y: r.y + 1, columns: Math.min(r.columns, measure(views) * size), rows }, (x, y) =>
      mix(INK, BRAND, ink.get(Math.floor((y + (size === 2 ? 1 : 0)) / size) * 1000 + Math.floor(x / size)) ?? 0))
    let y = r.y + 1 + rows
    text(frame, r.x, y, "views, estimated", { fg: hex(CREAM), bg })
    const made = `${e.postsLow}–${e.postsHigh} posts from Creators`
    text(frame, r.x + r.columns - widthOf(made), y, made, { fg: hex(CREAM), bg })
    y += 2

    // When the simulated posts went out, over the twelve hours.
    const bins = new Array<number>(Math.floor(r.columns / 3)).fill(0)
    for (const b of bursts) bins[Math.min(bins.length - 1, Math.floor(((minuteAt(b.at) - 540) / 720) * bins.length))]!++
    const most = Math.max(...bins, 1)
    const high = tall ? 3 : 2
    drawShader(frame, { x: r.x, y, columns: r.columns, rows: high }, (x, py) => {
      const n = bins[Math.floor(x / 3)] ?? 0
      return x % 3 < 2 && n > 0 && high * 2 - py <= Math.max(1, Math.round((n / most) * high * 2)) ? GRASS : INK
    })
    y += high
    text(frame, r.x, y, "09:00", { fg: QUIET, bg })
    text(frame, r.x + 8, y, "simulated posts through the day", { fg: QUIET, bg })
    text(frame, r.x + r.columns - 5, y, "21:00", { fg: QUIET, bg })
    text(frame, r.x, r.y + r.rows - 1, " enter ", { fg: hex(INK), bg: hex(BRAND), bold: true })
    text(frame, r.x + 8, r.y + r.rows - 1, "Plan this launch", { fg: hex(CREAM), bg, bold: true })
    const other = "r replay · e edit · q quit"
    text(frame, r.x + r.columns - widthOf(other), r.y + r.rows - 1, other, { fg: QUIET, bg })
    bar(frame, 0, "mimon", "getmimon.com", true)
    bar(frame, frame.rect.rows - 1, "A planning range, never a promise.", "npx getmimon")
  }

  function view(frame: Frame) {
    const { columns, rows } = frame.rect
    if (columns < MIN_COLUMNS || rows < MIN_ROWS) {
      text(frame, 0, 0, truncate(`Make the window at least ${MIN_COLUMNS} by ${MIN_ROWS}.`, columns))
      return
    }
    const wanted = estimate(plan.budgetUsd).postsLow
    if (wanted !== posts) {
      posts = wanted
      bursts = burstsFor(posts)
    }
    if (scene === "ask") {
      begin(frame.rect)
      ask(frame, frame.rect)
    } else if (scene === "play") {
      movie(frame, { x: 0, y: 1, columns, rows: rows - 3 })
    } else {
      result(frame, { x: 0, y: 1, columns, rows: rows - 2 })
    }
  }
  return { view, keys }
}
