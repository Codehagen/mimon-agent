// Mimon's colours, from the tokens on getmimon.com turned into sRGB. One accent: the yellow-green.
export const BRAND = 0xc5f13f
export const GRASS = 0x8dbe00
export const LEAF = 0x568502
export const MIST = 0xe1f2a5
export const CREAM = 0xf6f4ee
export const SKY_TOP = 0x060b09
export const SKY_LOW = 0x1c3a1c
export const INK = 0x0b100c
export const hex = (color: number): `#${string}` => `#${color.toString(16).padStart(6, "0")}`
