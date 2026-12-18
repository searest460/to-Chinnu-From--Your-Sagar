import manifest from '../fonts/manifest.json'

const urls = import.meta.glob('../fonts/*.woff2', {
  eager: true,
  query: '?url',
  import: 'default',
})

const FALLBACK =
  '"Cormorant Garamond", "Noto Serif", "Noto Serif Malayalam", "Nirmala UI", "Noto Sans", "Segoe UI", "Yu Gothic", "Malgun Gothic", "Microsoft YaHei", "Leelawadee UI", serif'

export async function loadFonts() {
  const stacks = {}
  await Promise.all(
    manifest.map(async (m) => {
      const url = urls[`../fonts/${m.file}`]
      if (!url) return
      ;(stacks[m.key] ||= []).push(m.family)
      try {
        const face = new FontFace(m.family, `url(${url})`, { weight: '600', style: 'normal' })
        await face.load()
        document.fonts.add(face)
      } catch (e) {
        console.warn('font failed', m.family, e)
      }
    })
  )
  for (const k in stacks) {
    stacks[k] = stacks[k].sort().map((f) => `"${f}"`).join(',') + ',' + FALLBACK
  }
  stacks._fallback = FALLBACK
  return stacks
}
