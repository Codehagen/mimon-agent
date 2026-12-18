import { drawShader, type Frame, type Rect } from "tui"
import { FONT, FONT_HEIGHT } from "./font.ts"

// A picture two pixels to a cell, painted each frame and handed to drawShader. After tui's
// examples/shared/pixels.ts (Apache-2.0, see NOTICE), with a layer of light that is added on top.
export let width = 1
export let height = 1
let colors = new Int32Array(2)
let light = new Float32Array(6)

export function begin(rect: Rect) {
  if (width !== rect.columns || height !== rect.rows * 2) {
    width = rect.columns
    height = rect.rows * 2
    colors = new Int32Array(width * height)
    light = new Float32Array(width * height * 3)
  }
  light.fill(0)
}

export function mix(under: number, over: number, cover: number) {
  const r = ((under >> 16) & 255) + (((over >> 16) & 255) - ((under >> 16) & 255)) * cover
  const g = ((under >> 8) & 255) + (((over >> 8) & 255) - ((under >> 8) & 255)) * cover
  const b = (under & 255) + ((over & 255) - (under & 255)) * cover
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)
}

export function plot(x: number, y: number, color: number, cover = 1) {
  x = Math.floor(x)
  y = Math.floor(y)
  if (x < 0 || y < 0 || x >= width || y >= height || cover <= 0) return
  const at = y * width + x
  colors[at] = cover >= 1 ? color : mix(colors[at]!, color, cover)
}

export const get = (x: number, y: number) => colors[y * width + x] ?? 0

/** Adds light at a pixel; it lands on the picture in `shine`. */
export function glow(x: number, y: number, color: number, amount: number) {
  x = Math.round(x)
  y = Math.round(y)
  if (x < 0 || y < 0 || x >= width || y >= height) return
  const at = (y * width + x) * 3
  light[at]! += ((color >> 16) & 255) * amount
  light[at + 1]! += ((color >> 8) & 255) * amount
  light[at + 2]! += (color & 255) * amount
}

/** A bright point with a faint one on each side. */
export function spark(x: number, y: number, color: number, amount: number) {
  glow(x, y, color, amount)
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) glow(x + dx, y + dy, color, amount * 0.28)
}

export function shine() {
  for (let at = 0; at < colors.length; at++) {
    const l = at * 3
    if (light[l]! + light[l + 1]! + light[l + 2]! < 1) continue
    const c = colors[at]!
    const r = Math.min(255, ((c >> 16) & 255) + light[l]!)
    const g = Math.min(255, ((c >> 8) & 255) + light[l + 1]!)
    const b = Math.min(255, (c & 255) + light[l + 2]!)
    colors[at] = (r << 16) | (g << 8) | b
  }
}

/** Covers the whole picture with one colour. */
export function veil(color: number, cover: number) {
  if (cover <= 0) return
  for (let at = 0; at < colors.length; at++) colors[at] = mix(colors[at]!, color, Math.min(1, cover))
}

export function present(frame: Frame, rect: Rect) {
  drawShader(frame, rect, (x, y) => colors[y * width + x] ?? 0)
}

const glyphOf = (value: string, index: number) => FONT[value.charCodeAt(index) - 32] ?? "0"

export function measure(value: string) {
  let total = 0
  for (let i = 0; i < value.length; i++) total += glyphOf(value, i).charCodeAt(0) - 48
  return total
}

/** Every inked pixel of a word, with its coverage from 0 to 1. */
export function inkOf(value: string): { x: number; y: number; cover: number }[] {
  const out: { x: number; y: number; cover: number }[] = []
  let left = 0
  for (let i = 0; i < value.length; i++) {
    const glyph = glyphOf(value, i)
    const across = glyph.charCodeAt(0) - 48
    for (let y = 0; y < FONT_HEIGHT; y++) {
      for (let x = 0; x < across; x++) {
        const cover = (glyph.charCodeAt(1 + y * across + x) - 48) / 9
        if (cover > 0) out.push({ x: left + x, y, cover })
      }
    }
    left += across
  }
  return out
}

/** A number from 0 to 1 that is always the same for the same two numbers. */
export function chance(a: number, b: number) {
  let v = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263)) | 0
  v = Math.imul(v ^ (v >>> 13), 1274126177)
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296
}

export const clamp = (n: number) => Math.max(0, Math.min(1, n))
/** Fast start, soft landing: things that arrive. */
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 4
/** Things already on screen that move. */
export const easeInOut = (t: number) => ((t = clamp(t)) < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)
