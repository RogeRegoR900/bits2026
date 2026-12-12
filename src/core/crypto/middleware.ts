import type { DBCore, DBCoreCursor, DBCoreTable, Middleware } from 'dexie'
import { open, seal } from './keys'

/**
 * Xifratge transparent de Dexie (DBCore). Cada registre es desa com
 * `{ <clau primària>, <camps indexats>, _c: <tot el registre xifrat> }`.
 * Les dates i categories indexades queden en clar perquè les consultes per rang funcionin;
 * els valors (fatiga, imports, notes...) només existeixen xifrats.
 * Els registres antics sense `_c` es llegeixen tal com són i es xifren en reescriure'ls.
 */

type Rec = Record<string, unknown>

function paths(t: DBCoreTable) {
  const out: string[] = []
  const add = (kp: string | string[] | null | undefined) => {
    if (typeof kp === 'string') out.push(kp)
    else if (Array.isArray(kp)) out.push(...kp)
  }
  add(t.schema.primaryKey.keyPath)
  for (const i of t.schema.indexes) add(i.keyPath)
  return out
}

export function encryptionMiddleware(tables: Set<string>): Middleware<DBCore> {
  return {
    stack: 'dbcore',
    name: 'clariana-encryption',
    create(down) {
      return {
        ...down,
        table(name) {
          const t = down.table(name)
          if (!tables.has(name)) return t
          const keep = paths(t)
          const pk = t.schema.primaryKey.keyPath as string | null

          const encrypt = (v: Rec) => {
            const out: Rec = { _c: seal(v) }
            for (const k of keep) if (v[k] !== undefined) out[k] = v[k]
            return out
          }
          const decrypt = (r: Rec | undefined) => {
            if (!r || typeof r._c !== 'string') return r
            const v = open<Rec>(r._c)
            if (pk && r[pk] !== undefined) v[pk] = r[pk]
            return v
          }
          const wrap = (c: DBCoreCursor): DBCoreCursor =>
            Object.create(c, {
              value: { get: () => decrypt(c.value as Rec) },
            })

          return {
            ...t,
            mutate(req) {
              if (req.type === 'add' || req.type === 'put') return t.mutate({ ...req, values: req.values.map((v) => encrypt(v as Rec)) })
              return t.mutate(req)
            },
            get: (req) => t.get(req).then((r) => decrypt(r as Rec)),
            getMany: (req) => t.getMany(req).then((rs) => rs.map((r) => decrypt(r as Rec))),
            query: (req) =>
              t.query(req).then((res) => (req.values ? { ...res, result: res.result.map((r) => decrypt(r as Rec)) } : res)),
            openCursor: (req) => t.openCursor(req).then((c) => (c && req.values !== false ? wrap(c) : c)),
          }
        },
      }
    },
  }
}
