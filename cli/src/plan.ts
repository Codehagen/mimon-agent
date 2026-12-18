// What a launch plan is: a website, a day and a budget. The same limits and the same public numbers as
// https://getmimon.com/pricing, worked out here so every command answers without the network.

export const SITE = "https://getmimon.com"
export const MIN_BUDGET = 2000
export const MAX_BUDGET = 100_000
export const DEFAULT_BUDGET = 5000
/** The budgets the form steps through. `--budget` takes any step of $100. */
export const BUDGETS = [2000, 3000, 5000, 7500, 10_000, 15_000, 25_000, 50_000, 100_000]

export interface Plan {
  website: string
  /** YYYY-MM-DD */
  date: string
  budgetUsd: number
}

export interface Estimate {
  postsLow: number
  postsHigh: number
  viewsLow: number
  viewsHigh: number
}

/** Something the person typed that can't be used. `field` is for `--json`. */
export class PlanError extends Error {
  field: "website" | "date" | "budget" | "command"
  constructor(field: PlanError["field"], message: string) {
    super(message)
    this.field = field
  }
}

/** "https://www.acme.com/app" or "acme.com" to the address Mimon stores. */
export function parseWebsite(input: string): string {
  const typed = input.trim()
  const problem = new PlanError("website", "Write a website like acme.com.")
  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`)
  } catch {
    throw problem
  }
  const web = url.protocol === "https:" || url.protocol === "http:"
  const host = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i.test(url.hostname)
  if (!web || !host || url.username || url.password || url.href.length > 300) throw problem
  return url.href
}

/** The name on screen: "acme.com". */
export const hostOf = (website: string) => new URL(website).hostname.replace(/^www\./, "")

export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export function addDays(iso: string, days: number): string {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number)
  return isoDay(new Date(y, m - 1, d + days))
}

/** A Tuesday at least two weeks out: time for Creators to read the brief and answer. */
export function suggestedDay(now = new Date()): string {
  const from = addDays(isoDay(now), 14)
  const [y = 0, m = 1, d = 1] = from.split("-").map(Number)
  return addDays(from, (9 - new Date(y, m - 1, d).getDay()) % 7)
}

export function parseDay(input: string, now = new Date()): string {
  // addDays rolls 2027-02-30 over to March, so a day that isn't in the calendar comes back different.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input) || addDays(input, 0) !== input) {
    throw new PlanError("date", "Write the launch day as YYYY-MM-DD.")
  }
  if (input < isoDay(now)) throw new PlanError("date", "That day has passed. Pick a later one.")
  return input
}

export function parseBudget(input: string): number {
  const n = Number(input.trim().replace(/^\$/, "").replace(/,/g, ""))
  if (!Number.isInteger(n) || n < MIN_BUDGET || n > MAX_BUDGET || n % 100 !== 0) {
    throw new PlanError("budget", "From $2,000 to $100,000, in steps of $100.")
  }
  return n
}

const round = (n: number) => (n >= 10_000 ? Math.round(n / 1000) * 1000 : Math.round(n / 100) * 100)

/** What a budget roughly buys, as on /pricing. A planning range, never a promise. */
export function estimate(budgetUsd: number): Estimate {
  return {
    postsLow: Math.floor(budgetUsd / 150),
    postsHigh: Math.floor(budgetUsd / 112.5),
    viewsLow: round((budgetUsd * 80) / 3),
    viewsHigh: round((budgetUsd * 250) / 3),
  }
}

/** The page where a person signs in, writes the brief and pays. Opening it books nothing. */
export function planUrl(plan: Plan): string {
  const url = new URL("/plan", SITE)
  url.searchParams.set("url", hostOf(plan.website) === plan.website.replace(/^https:\/\/|\/$/g, "") ? hostOf(plan.website) : plan.website)
  url.searchParams.set("date", plan.date)
  url.searchParams.set("budget", String(plan.budgetUsd))
  url.searchParams.set("utm_source", "cli")
  return url.href
}

export const usd = (n: number) => `$${n.toLocaleString("en-US")}`
export const compact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 0 }).format(n)
export function longDay(iso: string): string {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
}
