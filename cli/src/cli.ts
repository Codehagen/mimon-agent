#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process"
import { realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { compact, DEFAULT_BUDGET, estimate, hostOf, longDay, parseBudget, parseDay, parseWebsite, type Plan, PlanError, planUrl, suggestedDay, usd } from "./plan.ts"

const VERSION = "0.1.0"
const HELP = `getmimon: see your launch day on X, then plan it with Mimon.

Usage
  getmimon [website]           Watch a simulated launch day
  getmimon estimate <budget>   Posts and views a budget roughly buys
  getmimon plan <website>      A link to the launch, filled in

Options
  --date <YYYY-MM-DD>  Launch day. A Tuesday at least two weeks out if left out
  --budget <usd>       $2,000 to $100,000 in steps of $100. 5000 if left out
  --open               With plan: open the link in the browser
  --json               Print JSON, for scripts and agents
  --still              Skip the animation
  --motion             Animate even if the system asks for less motion
  -h, --help           Show this help
  -v, --version        Show the version

Examples
  getmimon acme.com
  getmimon estimate 5000 --json
  getmimon plan acme.com --date 2027-03-02 --budget 5000

Nothing is booked or charged from here. A person signs in, writes the brief and pays at getmimon.com.
Exit codes: 0 done, 1 failed, 2 something typed can't be used.
`

export interface Io {
  out: (line: string) => void
  err: (line: string) => void
  open: (url: string) => boolean
  /** Whether a person is looking at a terminal that can draw. */
  interactive: boolean
  show: (plan: Plan, ask: boolean, still: boolean) => Promise<{ plan: Plan; open: boolean }>
  lessMotion: () => boolean
}

const NOTE = "Estimates for planning, not a promise."

function printPlan(io: Io, plan: Plan, json: boolean) {
  const e = estimate(plan.budgetUsd)
  if (json) {
    const next = "A person opens url, signs in, writes the brief and pays. Nothing is booked yet."
    return io.out(JSON.stringify({ website: plan.website, date: plan.date, budgetUsd: plan.budgetUsd, estimate: e, url: planUrl(plan), next }, null, 2))
  }
  io.out(`${hostOf(plan.website)} · ${longDay(plan.date)} · ${usd(plan.budgetUsd)}`)
  io.out(`Roughly ${e.postsLow}–${e.postsHigh} posts and ${compact(e.viewsLow)}–${compact(e.viewsHigh)} views. ${NOTE}`)
  io.out(`Plan it: ${planUrl(plan)}`)
}

export async function run(argv: string[], io: Io): Promise<number> {
  const json = argv.includes("--json")
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        date: { type: "string" }, budget: { type: "string" }, open: { type: "boolean" }, json: { type: "boolean" },
        still: { type: "boolean" }, motion: { type: "boolean" }, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" },
      },
    })
    if (values.version) return io.out(VERSION), 0
    const [first, second] = positionals
    if (values.help || first === "help") return io.out(HELP.trimEnd()), 0

    const most = first === "estimate" || first === "plan" ? 2 : 1
    if (positionals.length > most) throw new PlanError("command", `Didn’t expect “${positionals[most]}”. See getmimon --help.`)

    if (first === "estimate") {
      const typed = second ?? values.budget
      if (!typed) throw new PlanError("budget", "Add a budget: getmimon estimate 5000")
      const budgetUsd = parseBudget(typed)
      const e = estimate(budgetUsd)
      if (json) io.out(JSON.stringify({ budgetUsd, ...e, note: NOTE }, null, 2))
      else io.out(`${usd(budgetUsd)}: roughly ${e.postsLow}–${e.postsHigh} posts and ${compact(e.viewsLow)}–${compact(e.viewsHigh)} views. ${NOTE}`)
      return 0
    }

    const website = first === "plan" ? second : first
    if (first === "plan" && !website) throw new PlanError("website", "Add a website: getmimon plan acme.com")
    if (first && first !== "plan" && !first.includes(".")) throw new PlanError("command", `No command called “${first}”. See getmimon --help.`)
    const plan: Plan = {
      website: website ? parseWebsite(website) : "",
      date: values.date ? parseDay(values.date) : suggestedDay(),
      budgetUsd: values.budget ? parseBudget(values.budget) : DEFAULT_BUDGET,
    }

    if (first === "plan" || json || !io.interactive) {
      if (!website) {
        if (json) throw new PlanError("website", "Add a website: getmimon acme.com --json")
        return io.out(HELP.trimEnd()), 0
      }
      printPlan(io, plan, json)
      if (values.open && !io.open(planUrl(plan))) io.err("Couldn’t open the browser. Use the link above.")
      return 0
    }

    const still = values.still || (!values.motion && io.lessMotion())
    const done = await io.show(plan, !website, still)
    if (done.plan.website) {
      printPlan(io, done.plan, false)
      if (done.open && !io.open(planUrl(done.plan))) io.err("Couldn’t open the browser. Use the link above.")
    }
    return 0
  } catch (error) {
    const typed = error instanceof PlanError || (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS")
    const message = error instanceof Error ? error.message : String(error)
    io.err(json ? JSON.stringify({ error: message, field: error instanceof PlanError ? error.field : "command" }) : message)
    return typed ? 2 : 1
  }
}

/** Opens a link without a shell, so nothing in it can run. */
function open(url: string): boolean {
  const [command, args] =
    process.platform === "darwin" ? ["open", [url]] as const
    : process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] as const
    : ["xdg-open", [url]] as const
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true })
    child.on("error", () => process.stderr.write("Couldn’t open the browser. Use the link above.\n"))
    child.unref()
    return true
  } catch {
    return false
  }
}

function lessMotion(): boolean {
  if (process.platform !== "darwin") return false
  try {
    return execFileSync("defaults", ["read", "com.apple.universalaccess", "reduceMotion"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() === "1"
  } catch {
    return false
  }
}

async function show(plan: Plan, ask: boolean, still: boolean) {
  // Only a person at a terminal needs the drawing code, so other commands start without it.
  const [{ runApp }, { createShow }] = await Promise.all([import("tui"), import("./show/app.ts")])
  let result = { plan, open: false }
  const app = runApp({ ...createShow({ plan, ask, still, onDone: (p, o) => { result = { plan: p, open: o }; app.stop() } }) })
  await app.done()
  return result
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await run(process.argv.slice(2), {
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
    open, lessMotion, show,
    interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY) && !process.env.NO_COLOR && process.env.TERM !== "dumb",
  })
}
