import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp } from "tui"
import { type Io, run } from "../src/cli.ts"
import { estimate, parseBudget, parseDay, parseWebsite, type Plan, planUrl, suggestedDay } from "../src/plan.ts"
import { createShow } from "../src/show/app.ts"
import { GLOBE_SECONDS } from "../src/show/globe.ts"
import { NIGHT_SECONDS } from "../src/show/night.ts"

async function cli(args: string[], over: Partial<Io> = {}) {
  const out: string[] = []
  const err: string[] = []
  const opened: string[] = []
  const shown: unknown[][] = []
  const code = await run(args, {
    out: (l) => out.push(l), err: (l) => err.push(l), open: (u) => (opened.push(u), true), interactive: false, lessMotion: () => false,
    show: async (plan, ask, still) => (shown.push([plan, ask, still]), { plan, open: false }),
    ...over,
  })
  return { code, out: out.join("\n"), err: err.join("\n"), opened, shown }
}

test("estimates match the public price tiers", () => {
  assert.deepEqual(estimate(2000), { viewsLow: 53_000, viewsHigh: 167_000 })
  assert.deepEqual(estimate(5000), { viewsLow: 133_000, viewsHigh: 417_000 })
})

test("what people type", () => {
  assert.equal(parseWebsite(" www.Acme.com/app "), "https://www.acme.com/app")
  for (const bad of ["", "acme", "localhost", "ftp://acme.com", "https://a:b@acme.com", "--x"]) assert.throws(() => parseWebsite(bad), bad)
  assert.equal(parseBudget("$5,000"), 5000)
  for (const bad of ["", "1900", "100100", "2050", "lots"]) assert.throws(() => parseBudget(bad), bad)
  const now = new Date(2026, 11, 18)
  assert.equal(parseDay("2026-12-18", now), "2026-12-18")
  for (const bad of ["2026-12-17", "2027-02-30", "18.12.2026"]) assert.throws(() => parseDay(bad, now), bad)
  for (let d = 1; d <= 14; d++) {
    const day = suggestedDay(new Date(2026, 11, d))
    assert.equal(new Date(`${day}T12:00`).getDay(), 2)
    assert.ok(new Date(`${day}T12:00`).getTime() - new Date(2026, 11, d).getTime() >= 14 * 86_400_000)
  }
})

test("the link carries the plan", () => {
  const url = new URL(planUrl({ website: "https://acme.com/a?b=c&d", date: "2027-03-02", budgetUsd: 5000 }))
  assert.equal(url.origin + url.pathname, "https://getmimon.com/plan")
  assert.equal(url.searchParams.get("url"), "https://acme.com/a?b=c&d")
  assert.equal(url.searchParams.get("date"), "2027-03-02")
  assert.equal(url.searchParams.get("budget"), "5000")
})

test("commands for scripts and agents", async () => {
  const e = await cli(["estimate", "5000", "--json"])
  assert.equal(e.code, 0)
  assert.equal(JSON.parse(e.out).viewsLow, 133_000)
  for (const args of [["estimate", "5000"], ["estimate", "5000", "--json"], ["acme.com"], ["plan", "acme.com", "--json"]])
    assert.doesNotMatch((await cli(args)).out, /\d[ \w]* (posts|Creators)|posts(Low|High)/, args.join(" "))
  const p = await cli(["plan", "acme.com", "--date", "2099-03-03", "--budget", "2000", "--json", "--open"])
  assert.equal(JSON.parse(p.out).date, "2099-03-03")
  assert.deepEqual(p.opened, [JSON.parse(p.out).url])
  const piped = await cli(["acme.com"])
  assert.match(piped.out, /Plan it: https:\/\/getmimon\.com\/plan\?url=acme\.com/)
  assert.equal(piped.shown.length, 0)
  assert.match((await cli([])).out, /^getmimon: see your launch day/)
})

test("mistakes exit with 2 and say what to change", async () => {
  for (const args of [["estimate"], ["estimate", "5"], ["plan"], ["plan", "acme"], ["launch"], ["acme.com", "b.com"], ["--nope"], ["--json"], ["acme.com", "--date", "tomorrow"]]) {
    const r = await cli(args)
    assert.equal(r.code, 2, args.join(" "))
    assert.ok(r.err, args.join(" "))
    assert.equal(r.out, "")
  }
  assert.equal(JSON.parse((await cli(["estimate", "5", "--json"])).err).field, "budget")
})

test("a terminal gets the show, and reduced motion is respected", async () => {
  const on = { interactive: true, lessMotion: () => true }
  assert.deepEqual((await cli([], on)).shown[0]!.slice(1), [true, true])
  assert.deepEqual((await cli(["acme.com", "--motion"], on)).shown[0]!.slice(1), [false, false])
})

function show(over: { ask?: boolean; still?: boolean; columns?: number; rows?: number; website?: string }) {
  const done: { plan: Plan; open: boolean }[] = []
  const app = createTestApp({
    columns: over.columns ?? 120, rows: over.rows ?? 36,
    ...createShow({ plan: { website: over.website ?? "", date: "2099-03-03", budgetUsd: 5000 }, ask: over.ask ?? false, still: over.still ?? false, onDone: (plan, open) => done.push({ plan, open }) }),
  })
  return { app, done }
}

test("answer three questions, watch, and open the plan", () => {
  const { app, done } = show({ ask: true })
  app.type("acme")
  app.press("enter")
  assert.ok(app.find("Write a website like acme.com."))
  app.type(".com")
  app.press("enter")
  app.press("right")
  app.press("enter")
  app.press("right")
  app.press("enter")
  assert.ok(app.find("Before launch day."))
  for (let i = 0; i < 10 * (GLOBE_SECONDS + NIGHT_SECONDS) + 5; i++) {
    app.advance(100)
    // Only the views estimate is stated, never how many Creators or posts.
    assert.doesNotMatch(app.screen().join("\n"), /\d+ (posts?|briefs|Creators)|Creator \d/)
  }
  assert.ok(app.find("Plan this launch"))
  app.press("enter")
  assert.deepEqual(done, [{ plan: { website: "https://acme.com/", date: "2099-03-04", budgetUsd: 7500 }, open: true }])
})

test("still goes straight to the result, skip and quit work, and every size draws", () => {
  assert.ok(show({ still: true, website: "https://acme.com/" }).app.find("Plan this launch"))
  const { app, done } = show({ website: "https://acme.com/" })
  app.press("space")
  assert.ok(app.find("Plan this launch"))
  app.press("q")
  assert.equal(done[0]!.open, false)
  for (const [columns, rows] of [[60, 20], [80, 24], [100, 30], [220, 70], [40, 10]] as const) {
    const small = show({ columns, rows, website: "https://a-very-long-product-name-indeed.example.com/" }).app
    for (let i = 0; i < 27; i++) small.advance(1000)
    assert.ok(small.find(columns === 40 ? "Make the window" : "Plan this launch"), `${columns}x${rows}`)
  }
})
