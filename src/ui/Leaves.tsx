import { Leaf } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useCalm } from './useCalm'

const seen = new Set<string>()

/** Unes fulles que cauen suaument, una sola vegada per setmana bona i sessió. */
export function Leaves({ id }: { id: string }) {
  const calm = useCalm()
  const [show, setShow] = useState(() => !seen.has(id))
  useEffect(() => {
    seen.add(id)
    const t = setTimeout(() => setShow(false), 3200)
    return () => clearTimeout(t)
  }, [id])
  if (calm || !show) return null
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <motion.span
          key={i}
          className={`absolute -top-6 ${i % 3 ? 'text-good' : 'text-primary'}`}
          style={{ left: `${4 + ((i * 37) % 90)}%` }}
          initial={{ y: 0, opacity: 0, rotate: i * 40 }}
          animate={{ y: 280, x: [0, i % 2 ? 18 : -18, 0], opacity: [0, 0.9, 0.9, 0], rotate: i * 40 + (i % 2 ? 160 : -160) }}
          transition={{ duration: 2.2, delay: 0.4 + (i % 5) * 0.16, ease: 'easeIn' }}
        >
          <Leaf size={14 + (i % 3) * 3} strokeWidth={2.2} fill="currentColor" fillOpacity={0.25} />
        </motion.span>
      ))}
    </div>
  )
}
