import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
const light = css.slice(css.indexOf(":root,"), css.indexOf("[data-theme='dark'] {"))
const dark = css.slice(css.indexOf("[data-theme='dark'] {"), css.indexOf('/* Accents'))
const token = (block, name) => block.match(new RegExp('--' + name + ':\\s*#([0-9a-f]{6})', 'i'))?.[1]
const rgb = (hex) => hex.match(/../g).map((v) => parseInt(v, 16))
const blend = (fg, bg, alpha) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha))
const luminance = (color) => {
  const [r, g, b] = color.map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const x = luminance(a), y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
describe.each([['clair', light, '12161e', 0.055], ['sombre', dark, 'ffffff', 0.065]])('contraste %s', (theme, block, ink, alpha) => {
  it('conserve 4,5:1 pour les textes sur le fond et la surface interne de référence', () => {
    const bg = rgb(token(block, 'bg'))
    const surfaces = [bg, blend(rgb(ink), bg, alpha)]
    for (const name of ['text', 'text-2', 'text-3', 'accent', 'c-good', 'c-bad', 'c-warn', 'c-protein', 'c-carb', 'c-fat', 'c-sleep', 'c-ev']) {
      const color = rgb(token(block, name))
      for (const surface of surfaces) expect(contrast(color, surface), theme + ' ' + name).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('conserve le contraste des quatre accents', () => {
    const bg = rgb(token(block, 'bg'))
    const surface = blend(rgb(ink), bg, alpha)
    for (const accent of ['emerald', 'indigo', 'coral']) {
      const match = css.match(new RegExp("\\[data-theme='" + (theme === 'clair' ? 'light' : 'dark') + "'\\]\\[data-accent='" + accent + "'\\]\\s*\\{([^}]+)"))
      expect(contrast(rgb(token(match[1], 'accent')), surface), accent).toBeGreaterThanOrEqual(4.5)
    }
  })
})

