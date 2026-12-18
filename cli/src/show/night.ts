import { BRAND, CREAM, GRASS, LEAF, MIST, SKY_LOW, SKY_TOP } from "./colors.ts"
import { FONT_HEIGHT } from "./font.ts"
import { chance, clamp, easeOut, get, glow, height, inkOf, measure, mix, plot, shine, spark, veil, width } from "./pixels.ts"

// Launch day: the launch post goes up and bursts into the product's name, then every Creator's post is a
// firework of its own. Sparks after tui's examples/fireworks.ts (Apache-2.0, see NOTICE); the stepped
// hills, the block moon and the block trees are the landscape on getmimon.com, at night.

export const CLIMB = 0.55
/** When the launch post bursts, and when its name starts to fall. */
export const LAUNCH = 0.65
const FALL = 2.3
const LIFE = 1.35
export const FIRST_POST = 2.5
export const LAST_POST = 8.2
export const NIGHT_SECONDS = 8.8
const MOST_BURSTS = 64

/** The clock on screen, in minutes: the launch post is out at 09:00 and the window is twelve hours. */
export function minuteAt(t: number) {
  if (t < FIRST_POST) return 540 + Math.round(20 * clamp((t - LAUNCH) / (FIRST_POST - LAUNCH)))
  return 560 + Math.round(700 * clamp((t - FIRST_POST) / (LAST_POST - FIRST_POST)))
}

export interface Burst { at: number; x: number; y: number; color: number; tip: number; power: number; ring: boolean }

/** A bigger budget, a fuller sky, up to what reads as separate lights. Decoration: the count says nothing about
 *  how many Creators post, and is never shown. Busiest right after the launch post. */
export function burstsFor(budgetUsd: number): Burst[] {
  const count = Math.min(Math.floor(budgetUsd / 150), MOST_BURSTS)
  return Array.from({ length: count }, (_, i) => {
    const part = count === 1 ? 0 : i / (count - 1)
    const tone = chance(i, 3)
    return {
      at: FIRST_POST + (LAST_POST - FIRST_POST) * part ** 1.3,
      x: 0.07 + 0.86 * ((i * 0.618 + 0.22) % 1),
      y: 0.12 + 0.48 * chance(i, 9),
      color: tone < 0.5 ? BRAND : tone < 0.75 ? GRASS : MIST,
      tip: tone < 0.75 ? MIST : BRAND,
      power: 0.7 + 0.5 * chance(i, 5),
      ring: chance(i, 12) < 0.25,
    }
  })
}

const BLOCK = 4
function ridge(x: number, base: number, rise: number, a: number, b: number) {
  const at = (Math.floor(x / BLOCK) * BLOCK) / 60
  return Math.round((base - rise * (0.62 * Math.sin(at * a + b) + 0.38 * Math.sin(at * a * 2.3 + b * 3))) / BLOCK) * BLOCK
}

let nameOf = ""
let name: ReturnType<typeof inkOf> = []
let nameWide = 0

function setName(value: string) {
  if (value === nameOf) return
  nameOf = value
  name = inkOf(value).filter((p) => p.cover > 0.3)
  nameWide = measure(value)
}

function climb(x: number, top: number, shore: number, age: number, color: number) {
  const done = 1 + age / CLIMB
  for (let step = 0; step < 14; step++) {
    const part = Math.max(0, done - step * 0.014)
    const y = shore - 3 - (shore - 3 - top) * (1 - (1 - part) ** 2.2)
    spark(x + Math.sin(part * 24) * 0.8 * (1 - part), y, step === 0 ? CREAM : color, (1 - step / 14) * 0.8)
  }
}

function flash(x: number, y: number, age: number, size: number) {
  const on = clamp(1 - age / 0.22)
  if (on === 0) return
  for (let dy = -size; dy <= size; dy++) {
    for (let dx = -size; dx <= size; dx++) glow(x + dx, y + dy, CREAM, clamp(1 - Math.hypot(dx, dy) / size) ** 2 * on * 1.5)
  }
}

/** The launch post's sparks fly out and stop as the product's name, hold, and drop. */
function drawName(t: number, shore: number) {
  const age = t - LAUNCH
  const x0 = width / 2
  const y0 = shore * 0.36
  if (age < 0) {
    if (age > -CLIMB) climb(x0, y0, shore, age, BRAND)
    return
  }
  flash(x0, y0, age, 11)
  const size = Math.max(1, Math.min(3, Math.floor((width * 0.86) / nameWide)))
  const left = x0 - (nameWide * size) / 2
  const top = y0 - (FONT_HEIGHT * size) / 2
  name.forEach((p, i) => {
    const out = easeOut(age / (0.35 + 0.2 * chance(i, 2)))
    const drop = Math.max(0, t - FALL - 0.25 * chance(i, 4))
    const fade = clamp(1 - drop / 0.55)
    if (fade === 0) return
    const twinkle = 0.86 + 0.14 * Math.sin(t * 7 + i * 2.1)
    for (let a = 0; a < size; a++) {
      for (let b = 0; b < size; b++) {
        const x = x0 + (left + p.x * size + a - x0) * out
        const y = y0 + (top + p.y * size + b - y0) * out + 70 * drop * drop
        if (y < shore) glow(x, y, drop > 0 ? GRASS : BRAND, p.cover * fade * twinkle)
      }
    }
  })
}

function drawBurst(b: Burst, index: number, t: number, shore: number, room: number) {
  const age = t - b.at
  if (age < -CLIMB || age > LIFE) return
  const x0 = b.x * room
  const y0 = b.y * shore
  if (age < 0) return climb(x0, y0, shore, age, GRASS)
  const scale = (Math.min(height, width) / 96) * b.power
  flash(x0, y0, age, Math.round(3 + 3 * scale))
  const fade = 1 - (age / LIFE) ** 2
  const count = Math.round(50 + 50 * scale)
  for (let n = 0; n < count; n++) {
    const angle = chance(n, index * 31 + 1) * Math.PI * 2
    const out = b.ring ? 0.95 + 0.08 * chance(n, index + 90) : 0.2 + 0.8 * Math.sqrt(chance(n, index * 17 + 5))
    const speed = 46 * scale * out
    const twinkle = age > 0.8 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 17 + n * 2.4)) : 1
    for (let step = 0; step < 7; step++) {
      const then = age - step * 0.024
      if (then < 0) break
      const reach = (1 - Math.exp(-1.7 * then)) / 1.7
      const x = x0 + Math.cos(angle) * speed * reach
      const y = y0 + Math.sin(angle) * speed * reach * (b.ring ? 0.55 : 1) + 13 * scale * then * then
      if (y >= shore) continue
      const strength = fade * twinkle * (1 - step / 7) ** 1.6
      if (step === 0) spark(x, y, age < 0.9 ? b.tip : b.color, strength)
      else glow(x, y, b.color, strength * 0.55)
    }
  }
}

/** `room` is how much of the width the bursts use, so none hides behind the list.
 *  The picture `t` seconds into launch day. A negative `t` is the quiet evening before it. */
export function drawNight(t: number, host: string, bursts: Burst[], room = width) {
  setName(host)
  const shore = Math.floor((height * 0.82) / BLOCK) * BLOCK
  let lit = t >= LAUNCH ? clamp(1 - (t - LAUNCH) / 0.5) * 1.6 : 0
  for (const b of bursts) if (t >= b.at) lit = Math.max(lit, clamp(1 - (t - b.at) / 0.25))

  for (let y = 0; y < shore; y++) {
    const sky = mix(mix(SKY_TOP, SKY_LOW, (y / shore) ** 1.7), MIST, lit * 0.07)
    for (let x = 0; x < width; x++) {
      plot(x, y, y < shore * 0.6 && chance(x, y * 7 + 2) < 0.004 ? mix(sky, CREAM, 0.25 + 0.45 * chance(x, y)) : sky)
    }
  }
  // The block moon: the homepage's sun, after hours.
  const unit = Math.max(1, Math.round(height / 56))
  for (let r = -5; r <= 5; r++) {
    for (let c = -5; c <= 5; c++) {
      const d = Math.hypot(r, c)
      if (d > 5.4) continue
      const cover = d < 2.6 ? 0.5 : d < 4 ? 0.24 : 0.09
      for (let a = 0; a < unit; a++) for (let b = 0; b < unit; b++) plot(width * 0.87 + c * unit + a, shore * 0.2 + r * unit + b, MIST, cover)
    }
  }
  if (t >= 0) {
    drawName(t, shore)
    bursts.forEach((b, i) => drawBurst(b, i, t, shore, room))
    shine()
  }

  // The hills, far to near. A burst catches their edges.
  const hills = [
    { base: shore - height * 0.2, rise: height * 0.12, a: 2.1, b: 0.4, color: 0x1a361c },
    { base: shore - height * 0.12, rise: height * 0.09, a: 2.7, b: 2.6, color: 0x112513 },
    { base: shore - height * 0.05, rise: height * 0.05, a: 3.4, b: 4.4, color: 0x09150b },
  ]
  hills.forEach((h, layer) => {
    for (let x = 0; x < width; x++) {
      const top = ridge(x, h.base, h.rise, h.a, h.b)
      for (let y = Math.max(0, top); y < shore; y++) plot(x, y, y === top && top < shore - 2 ? mix(h.color, LEAF, 0.3 + lit * 0.4) : mix(h.color, GRASS, lit * 0.05))
    }
    if (layer !== 1) return
    for (let i = 0; i < width / 18; i++) {
      const x = Math.floor((i * 18 + chance(i, layer * 8) * 15) / BLOCK) * BLOCK + 2
      const foot = ridge(x, h.base, h.rise, h.a, h.b)
      for (const [w, from, to] of [[1, 8, 9], [2, 5, 8], [3, 2, 5], [0, 0, 2]] as const) {
        for (let up = from; up < to; up++) for (let dx = -w; dx <= w; dx++) plot(x + dx, foot - 1 - up, mix(h.color, LEAF, 0.16 + lit * 0.14))
      }
    }
  })
  // The lake: everything above it turned over, pulled sideways by ripples and dimmer with depth.
  for (let y = shore; y < height; y++) {
    const deep = (y - shore) / Math.max(1, height - shore)
    const from = Math.round(shore - 1 - (y - shore) * 3.4)
    for (let x = 0; x < width; x++) {
      const move = Math.max(0, t)
      const ripple = Math.sin(y * 1.7 + move * 2.6 + Math.sin(x * 0.07 + move) * 2) * (1 + deep * 3)
      const above = get(Math.max(0, Math.min(width - 1, Math.round(x + ripple))), Math.max(0, from))
      plot(x, y, mix(0x07100b, above, 0.8 - deep * 0.35))
    }
  }
  if (t >= 0) veil(SKY_TOP, 1 - t / 0.15)
}
