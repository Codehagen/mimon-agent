import { BRAND, SKY_TOP } from "./colors.ts"
import { LAND_ROWS } from "./land.ts"
import { chance, clamp, easeInOut, easeOut, glow, height, plot, shine, veil, width } from "./pixels.ts"

// Before launch day: the briefs go out. A lit globe after tui's examples/regions.ts (Apache-2.0, see
// NOTICE), in Mimon's colours. The places are an illustration, not where anyone lives.

const RAD = Math.PI / 180
const TILT = 28 * RAD
const SIN = Math.sin(TILT)
const COS = Math.cos(TILT)
const LIGHT = [-0.62, 0.38, 0.685] as const

const land = new Uint8Array(360 * 180)
LAND_ROWS.forEach((line, row) => {
  for (let i = 0; i < line.length; i++) {
    const digit = Number.parseInt(line[i]!, 16)
    for (let bit = 0; bit < 4; bit++) land[row * 360 + i * 4 + bit] = (digit >> (3 - bit)) & 1
  }
})

interface Place { x: number; y: number; z: number; leaves: number }
function place(lat: number, lon: number, leaves: number): Place {
  const a = lat * RAD
  const b = lon * RAD
  return { x: Math.cos(a) * Math.sin(b), y: Math.sin(a), z: Math.cos(a) * Math.cos(b), leaves }
}
const HOME = place(59.9, 10.7, 0)
const PLACES = [
  [51.5, -0.1], [40.7, -74], [52.5, 13.4], [48.9, 2.3], [37.8, -122.4], [43.7, -79.4], [40.4, -3.7], [30.3, -97.7],
  [38.7, -9.1], [41.9, 12.5], [47.4, 8.5], [34, -118.2], [53.3, -6.3], [25.8, -80.2], [47.6, -122.3], [59.3, 18.1],
].map(([lat, lon], i) => place(lat!, lon!, 0.1 + i * 0.065))

// One idea, so one beat: the briefs fan out, then straight down into launch day.
export const GLOBE_SECONDS = 2.2
const DIVE = 0.45
const FLIGHT = 0.55

let cx = 0
let cy = 0
let radius = 1
let facing = 0
let sx = 0
let sy = 0
let depth = 0

function project(x: number, y: number, z: number, lift: number) {
  const s = Math.sin(facing)
  const c = Math.cos(facing)
  const vx = (x * c - z * s) * (1 + lift)
  const tz = (x * s + z * c) * (1 + lift)
  const ty = y * (1 + lift)
  sx = cx + vx * radius
  sy = cy - (ty * COS - tz * SIN) * radius
  depth = ty * SIN + tz * COS
  return depth > 0.05
}

function splat(amount: number, reach: number) {
  const strength = amount * clamp(depth * 2.6)
  for (let y = Math.floor(sy - reach); y <= sy + reach; y++) {
    for (let x = Math.floor(sx - reach); x <= sx + reach; x++) {
      const share = Math.max(0, 1 - Math.hypot(x - sx, y - sy) / reach)
      if (share > 0) glow(x, y, BRAND, strength * share * share)
    }
  }
}

function surface(u: number, v: number): number {
  const d2 = u * u + v * v
  if (d2 > 1) {
    const out = Math.sqrt(d2)
    const air = Math.exp(-(out - 1) * 20) * 0.5 * (0.35 + 0.65 * Math.max(0, (u * LIGHT[0] + v * LIGHT[1]) / out + 0.3))
    return color(0.024 + 0.35 * air, 0.043 + 0.62 * air, 0.035 + 0.2 * air)
  }
  const z = Math.sqrt(1 - d2)
  const lit = u * LIGHT[0] + v * LIGHT[1] + z * LIGHT[2]
  const lat = Math.asin(Math.max(-1, Math.min(1, v * COS + z * SIN)))
  const lon = Math.atan2(u, -v * SIN + z * COS) + facing
  const mx = Math.floor((((lon / RAD + 180) % 360) + 360) % 360)
  const my = Math.max(0, Math.min(179, Math.floor(90 - lat / RAD)))
  const ground = land[my * 360 + mx]!
  const day = clamp((lit + 0.12) / 0.34)
  const sun = (0.1 + 0.95 * Math.max(0, lit)) * day
  const dry = 0.5 + 0.5 * Math.sin(lon * 3.1 + 1.3) * Math.sin(lat * 5.2)
  const city = ground && chance(mx, my) > 0.86 ? (0.25 + 0.6 * chance(my, mx)) * (1 - day) : 0
  const rim = (1 - z) ** 3 * (0.15 + 0.6 * day)
  return ground
    ? color((0.22 + 0.22 * dry) * sun + city + 0.4 * rim, (0.42 + 0.14 * dry) * sun + city * 0.95 + 0.7 * rim, 0.08 * sun + city * 0.4 + 0.25 * rim)
    : color(0.02 + 0.03 * sun + 0.4 * rim, 0.045 + 0.12 * sun + 0.7 * rim, 0.04 + 0.1 * sun + 0.25 * rim)
}
const color = (r: number, g: number, b: number) =>
  (Math.round(clamp(r) * 255) << 16) | (Math.round(clamp(g) * 255) << 8) | Math.round(clamp(b) * 255)

/** How many briefs have landed at `t` seconds. */
export const landed = (t: number) => PLACES.filter((p) => t >= p.leaves + FLIGHT).length

export function drawGlobe(t: number) {
  // The way into launch day is down through the air: the globe grows past the frame as it darkens.
  const dive = easeInOut((t - (GLOBE_SECONDS - DIVE)) / (DIVE * 2)) * 2
  radius = Math.min(width, height) * 0.43 * (1 + dive * 4)
  cx = width / 2
  cy = height / 2 + dive * height * 0.5
  // A quick turn that settles as the arcs land.
  facing = (-95 + 50 * easeOut(t / 2)) * RAD
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5 - cx) / radius
      const v = (cy - y - 0.5) / radius
      const star = u * u + v * v > 1.2 && chance(x, y * 7 + 2) < 0.004 ? 0.25 + 0.5 * chance(x, y) : 0
      plot(x, y, star ? color(star, star, star * 0.9) : surface(u, v))
    }
  }
  const size = Math.max(1, radius / 44)
  if (project(HOME.x, HOME.y, HOME.z, 0)) splat(1.4, 2.4 * size)
  for (const p of PLACES) {
    const angle = Math.acos(Math.min(1, HOME.x * p.x + HOME.y * p.y + HOME.z * p.z))
    const progress = clamp((t - p.leaves) / FLIGHT)
    if (progress <= 0) continue
    const end = easeOut(progress)
    const steps = Math.ceil(angle * radius)
    for (let step = 0; step <= steps * end; step++) {
      const k = step / steps
      const a = Math.sin((1 - k) * angle) / Math.sin(angle)
      const b = Math.sin(k * angle) / Math.sin(angle)
      const lift = Math.sin(Math.PI * k) * (0.03 + 0.1 * angle)
      if (!project(HOME.x * a + p.x * b, HOME.y * a + p.y * b, HOME.z * a + p.z * b, lift)) continue
      const tail = progress < 1 ? clamp(1 - (end - k) / 0.35) : 0
      splat(0.16 + 0.8 * tail * tail, 1.2 * size)
    }
    if (progress >= 1 && project(p.x, p.y, p.z, 0)) {
      const since = t - p.leaves - FLIGHT
      splat(1.1, 1.6 * size + 2.5 * size * Math.max(0, 1 - since / 0.4))
    }
  }
  shine()
  // No fade in: the first frame is also the film's thumbnail.
  veil(SKY_TOP, (t - (GLOBE_SECONDS - 0.22)) / 0.22)
}
