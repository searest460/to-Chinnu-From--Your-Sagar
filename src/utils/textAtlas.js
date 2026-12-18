import * as THREE from 'three'

const FONT_PX = 84
const CELL = 128
const PAD = 16
const ATLAS_W = 4096

const SIZE = {
  latin: 1.18,
  greek: 1.06,
  urdu: 0.78,
  jp: 0.95,
  kr: 0.95,
  sc: 0.95,
  tc: 0.95,
  arabic: 1.1,
  hebrew: 1.05,
}

export function buildAtlas(phrases, stacks) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const fallback = stacks._fallback || '"Cormorant Garamond", "Noto Serif", serif'

  const measured = phrases.map((p) => {
    let px = FONT_PX * (SIZE[p.font] || 1)
    let m
    for (let i = 0; i < 6; i++) {
      ctx.font = `600 ${px}px ${stacks[p.font] || fallback}`
      ctx.direction = p.rtl ? 'rtl' : 'ltr'
      m = ctx.measureText(p.text)
      const ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
      if (ink <= CELL - PAD * 1.5) break
      px *= (CELL - PAD * 1.5) / ink
    }
    const inkW = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight)
    return { ...p, px, m, w: inkW + PAD * 2 }
  })

  let x = 0
  let y = 0
  for (const e of measured) {
    if (x + e.w > ATLAS_W) {
      x = 0
      y += CELL
    }
    e.x = x
    e.y = y
    x += e.w
  }

  const H = THREE.MathUtils.ceilPowerOfTwo(y + CELL)
  canvas.width = ATLAS_W
  canvas.height = H
  ctx.clearRect(0, 0, ATLAS_W, H)
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'

  const entries = measured.map((e, i) => {
    ctx.font = `600 ${e.px}px ${stacks[e.font] || fallback}`
    ctx.direction = e.rtl ? 'rtl' : 'ltr'
    ctx.textAlign = 'left'
    const m = ctx.measureText(e.text)
    const left = e.x + PAD + m.actualBoundingBoxLeft
    const base = e.y + CELL / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    ctx.fillText(e.text, e.rtl ? e.x + PAD + m.actualBoundingBoxLeft : left, base)
    return {
      id: i,
      lang: e.lang,
      text: e.text,
      personal: Boolean(e.personal),
      aspect: e.w / CELL,
      uv: [e.x / ATLAS_W, 1 - (e.y + CELL) / H, (e.x + e.w) / ATLAS_W, 1 - e.y / H],
    }
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 8
  texture.needsUpdate = true
  return { texture, entries, canvas }
}
