import { toCanvas } from 'html-to-image'

/*
 * PDF generat al dispositiu. `window.print()` no serveix al mòbil (a l'app instal·lada sovint no fa res),
 * així que es fotografia el document A4, es talla en pàgines sense partir files ni blocs i es munta el fitxer.
 */

// Mides en mm: A4 amb els marges del document; el peu va dins del marge de baix.
const A4 = { w: 210, h: 297, side: 14, top: 14, bottom: 16 }
const CONTENT_W = A4.w - 2 * A4.side
const CONTENT_H = A4.h - A4.top - A4.bottom
/** Màxim de píxels d'un llenç a Safari d'iOS és uns 16 milions: es deixa marge. */
const MAX_PIXELS = 14_000_000

/** On es talla cada pàgina, en píxels CSS des de dalt del document. */
function pageCuts(doc: HTMLElement, pageH: number) {
  const origin = doc.getBoundingClientRect().top
  const height = doc.getBoundingClientRect().height
  // Trossos que no es poden partir. Un títol va sempre amb el que ve a sota.
  const blocks = [...doc.querySelectorAll('header, .keep, tr, li, p, .stats, .legend, .lines, svg, h2, h3')]
    .map((el) => {
      const box = el.getBoundingClientRect()
      const next = el.matches('h2, h3, .lead') ? el.nextElementSibling : null
      const bottom = next ? Math.min(next.getBoundingClientRect().bottom, next.getBoundingClientRect().top + 60) : box.bottom
      return { top: box.top - origin, bottom: bottom - origin }
    })
    .filter((b) => b.bottom - b.top < pageH)

  const cuts = [0]
  while (height - cuts[cuts.length - 1] > pageH) {
    const start = cuts[cuts.length - 1]
    let end = start + pageH
    for (;;) {
      const hit = blocks.filter((b) => b.top < end && b.bottom > end && b.top > start)
      if (!hit.length) break
      end = Math.min(...hit.map((b) => b.top))
    }
    cuts.push(end)
  }
  cuts.push(height)
  return cuts
}

const jpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Uint8Array>((ok, ko) => canvas.toBlob((b) => (b ? b.arrayBuffer().then((a) => ok(new Uint8Array(a))) : ko(new Error('canvas'))), 'image/jpeg', 0.92))

/** Un PDF mínim: una imatge JPEG a pàgina sencera per full. */
function assemble(pages: { data: Uint8Array; w: number; h: number }[]) {
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (x: string | Uint8Array) => {
    const bytes = typeof x === 'string' ? enc.encode(x) : x
    parts.push(bytes)
    length += bytes.length
  }
  const object = (id: number, dict: string, stream?: Uint8Array) => {
    offsets[id] = length
    push(`${id} 0 obj\n${dict}\n`)
    if (stream) {
      push('stream\n')
      push(stream)
      push('\nendstream\n')
    }
    push('endobj\n')
  }
  const pt = (mm: number) => ((mm * 72) / 25.4).toFixed(2)

  push('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
  pages.forEach((p, i) => {
    const id = 3 + i * 3
    const draw = enc.encode(`q ${pt(A4.w)} 0 0 ${pt(A4.h)} 0 0 cm /P Do Q`)
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(A4.w)} ${pt(A4.h)}] /Resources << /XObject << /P ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`)
    object(id + 1, `<< /Length ${draw.length} >>`, draw)
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.data.length} >>`, p.data)
  })

  const count = 3 + pages.length * 3
  const xref = length
  push(`xref\n0 ${count}\n0000000000 65535 f \n`)
  for (let id = 1; id < count; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)
  return new Blob(parts as BlobPart[], { type: 'application/pdf' })
}

export async function makePdf(doc: HTMLElement, filename: string) {
  await document.fonts.ready
  await Promise.all([...doc.querySelectorAll('img')].map((img) => img.decode().catch(() => {})))
  const { width, height } = doc.getBoundingClientRect()
  const ratio = Math.min(2.3, Math.sqrt(MAX_PIXELS / (width * height)))
  const shot = await toCanvas(doc, { pixelRatio: ratio, backgroundColor: '#fff' })
  const scale = shot.width / width // píxels de la foto per píxel CSS
  const mm = shot.width / CONTENT_W // píxels de la foto per mil·límetre de paper
  const cuts = pageCuts(doc, (CONTENT_H * width) / CONTENT_W)

  const pages = []
  for (let i = 0; i < cuts.length - 1; i++) {
    const page = document.createElement('canvas')
    page.width = Math.round(A4.w * mm)
    page.height = Math.round(A4.h * mm)
    const g = page.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, page.width, page.height)
    const y = cuts[i] * scale
    const h = Math.min(shot.height - y, (cuts[i + 1] - cuts[i]) * scale)
    g.drawImage(shot, 0, y, shot.width, h, A4.side * mm, A4.top * mm, shot.width, h)
    g.fillStyle = '#4f6b5a'
    g.font = `${2.7 * mm}px system-ui, sans-serif`
    g.fillText('Clariana · eina d’autoconeixement, no substitueix el diagnòstic', A4.side * mm, (A4.h - 7) * mm)
    g.textAlign = 'right'
    g.fillText(`${i + 1} / ${cuts.length - 1}`, (A4.w - A4.side) * mm, (A4.h - 7) * mm)
    pages.push({ data: await jpeg(page), w: page.width, h: page.height })
  }
  return new File([assemble(pages)], filename, { type: 'application/pdf' })
}
