type Point = [number, number]
export interface Bounds { left: number; right: number; top: number; bottom: number }

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))

function tempBand(line: Point[], left: number, right: number) {
  let low = Infinity
  let high = -Infinity
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]
    const [bx, by] = line[i]
    if (bx < left || ax > right) continue
    const slope = (by - ay) / (bx - ax)
    const y1 = ay + (Math.max(ax, left) - ax) * slope
    const y2 = by - (bx - Math.min(bx, right)) * slope
    low = Math.min(low, y1, y2)
    high = Math.max(high, y1, y2)
  }
  return { low, high }
}

/** Col·loca les marques dins del gràfic. Totes les distàncies són en unitats del viewBox. */
export function chartPlacement(width: number, top: number, bottom: number, line: Point[], occupied: Bounds[]) {
  return (hourX: number, targetY: number, radius: number) => {
    const gap = 1.5
    const anchor = clamp(hourX, radius, width - radius)
    let best = { x: anchor, y: clamp(targetY, top + radius, bottom - radius) }
    let bestOverlap = Infinity
    let bestDistance = Infinity

    function tryColumn(x: number) {
      const left = x - radius - gap
      const right = x + radius + gap
      const blocked = occupied.filter((b) => b.left < right && b.right > left)
      // Tallem els segments als dos extrems de la icona, també quan la línia és molt dreta.
      const { low, high } = tempBand(line, left, right)
      if (low <= high) blocked.push({ left, right, top: low - 1.5, bottom: high + 1.5 })

      // L'àrea tapada varia linealment entre contactes de vores.
      const reach = radius + gap
      function evaluate(candidate: number) {
        const y = clamp(candidate, top + radius, bottom - radius)
        let overlap = 0
        for (const b of blocked) {
          const w = Math.min(right, b.right) - Math.max(left, b.left)
          const h = Math.min(y + reach, b.bottom) - Math.max(y - reach, b.top)
          if (h > 1e-8) overlap += w * h
        }
        const distance = Math.hypot(2 * (x - anchor), y - targetY)
        if (overlap > bestOverlap || (overlap === bestOverlap && distance >= bestDistance)) return
        best = { x, y }
        bestOverlap = overlap
        bestDistance = distance
      }
      evaluate(targetY)
      for (const b of blocked) {
        for (const edge of [b.top, b.bottom]) {
          evaluate(edge - reach)
          evaluate(edge + reach)
        }
      }
    }

    tryColumn(anchor)
    for (let dx = 1; dx <= width; dx++) {
      if (bestOverlap === 0 && dx * 2 >= bestDistance) break
      if (anchor - dx >= radius) tryColumn(anchor - dx)
      if (anchor + dx <= width - radius) tryColumn(anchor + dx)
    }
    occupied.push({ left: best.x - radius, right: best.x + radius, top: best.y - radius, bottom: best.y + radius })
    return best
  }
}

/** Els registres comparteixen grup (una sola bola amb comptador) si no hi caben de costat. */
export function layoutRecords<T extends { x: number; y: number }>(
  records: T[], width: number, top: number, radius: number, line: Point[], obstacles: Bounds[],
) {
  const gap = 2
  const diameter = radius * 2
  const groups: T[][] = []
  for (const record of [...records].sort((a, b) => a.x - b.x)) {
    const last = groups.at(-1)
    if (last && record.x - last[0].x < diameter + gap) last.push(record)
    else groups.push([record])
  }

  while (true) {
    const occupied = [...obstacles]
    const placed = []
    let i = 0
    for (; i < groups.length; i++) {
      const items = groups[i]
      const first = items[0]
      const anchor = clamp(first.x, radius, width - radius)
      let best: { x: number; y: number } | undefined
      let cost = Infinity
      // Provem la columna de l'hora i després les veïnes.
      for (let dx = 0; dx <= width && 2 * dx <= cost; dx++) {
        for (const x of dx ? [anchor - dx, anchor + dx] : [anchor]) {
          if (x < radius || x > width - radius) continue
          const left = x - radius - gap
          const right = x + radius + gap
          const ceiling = tempBand(line, left, right).low - radius - 3.5
          let start = top + radius
          const blocked = occupied.filter(b => b.left < right && b.right > left).sort((a, b) => a.top - b.top)
          function tryGap(end: number) {
            if (start > end) return
            const y = clamp(first.y, start, end)
            const distance = Math.hypot(2 * dx, y - first.y)
            if (distance < cost) {
              cost = distance
              best = { x, y }
            }
          }
          for (const b of blocked) {
            tryGap(Math.min(ceiling, b.top - gap - radius))
            start = Math.max(start, b.bottom + gap + radius)
          }
          tryGap(ceiling)
        }
      }
      if (!best) break
      const { x, y } = best
      occupied.push({ left: x - radius, right: x + radius, top: y - radius, bottom: y + radius })
      placed.push({ items, x, y })
    }
    if (i === groups.length) return { placed, occupied }
    if (groups.length === 1) return null
    // Si un grup no hi cap, unim-lo al veí més proper i tornem a repartir l'espai.
    const left = i > 0 && (i + 1 === groups.length || groups[i][0].x - groups[i-1][0].x <= groups[i+1][0].x - groups[i][0].x)
    const index = left ? i - 1 : i
    groups[index].push(...groups.splice(index + 1, 1)[0])
  }
}
