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
  /** `maxShift`: quant es pot apartar de la seva hora com a molt (perquè l'hora segueixi sent la bona). */
  return (hourX: number, targetY: number, radius: number, maxShift = width) => {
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
    for (let dx = 1; dx <= maxShift; dx++) {
      if (bestOverlap === 0 && dx * 2 >= bestDistance) break
      if (anchor - dx >= radius) tryColumn(anchor - dx)
      if (anchor + dx <= width - radius) tryColumn(anchor + dx)
    }
    occupied.push({ left: best.x - radius, right: best.x + radius, top: best.y - radius, bottom: best.y + radius })
    return best
  }
}

/**
 * Lloc per a una etiqueta que toca una línia: a sobre o a sota del punt `x0` i, si està ocupat, el més a prop
 * possible resseguint la línia. `null` si no hi cap enlloc a prop (millor no mostrar-la que tapar res).
 */
export function labelSpot(x0: number, lineY: (x: number) => number, hw: number, hh: number, area: Bounds, line: Point[], taken: Bounds[]) {
  for (let dx = 0; dx <= 64; dx += 4) {
    for (const x of dx ? [x0 + dx, x0 - dx] : [clamp(x0, area.left + hw, area.right - hw)]) {
      if (x < area.left + hw || x > area.right - hw) continue
      const { low, high } = tempBand(line, x - hw, x + hw)
      const onLine = low <= high ? { low, high } : { low: lineY(x), high: lineY(x) }
      for (const y of [onLine.low - hh - 3, onLine.high + hh + 3]) {
        const box = { left: x - hw, right: x + hw, top: y - hh, bottom: y + hh }
        if (box.top < area.top || box.bottom > area.bottom) continue
        if (!taken.some((b) => b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top)) return { x, y }
      }
    }
  }
  return null
}

/** El lloc lliure més proper a un punt, en qualsevol direcció i sense tocar la línia. Si tot és ple, el punt mateix. */
export function freeSpot(x0: number, y0: number, hw: number, hh: number, area: Bounds, line: Point[], taken: Bounds[]) {
  let best = { x: clamp(x0, area.left + hw, area.right - hw), y: clamp(y0, area.top + hh, area.bottom - hh) }
  let bestDistance = Infinity
  for (let x = area.left + hw; x <= area.right - hw; x += 4) {
    const { low, high } = tempBand(line, x - hw, x + hw)
    for (let y = area.top + hh; y <= area.bottom - hh; y += 4) {
      const d = Math.hypot(x - x0, y - y0)
      if (d >= bestDistance || (y + hh > low && y - hh < high)) continue
      if (taken.some((b) => b.left < x + hw && b.right > x - hw && b.top < y + hh && b.bottom > y - hh)) continue
      best = { x, y }
      bestDistance = d
    }
  }
  return best
}
