/**
 * Worker de Clariana: serveix la web estàtica i una sola cosa més, la llista d'enllaços aturats.
 * No guarda cap dada de salut: només identificadors aleatoris d'enllaços revocats.
 *   GET  /api/revoked/:id  → { revoked: boolean }
 *   POST /api/revoke {key} → l'identificador és el hash de la clau: només qui va crear l'enllaç el pot aturar.
 */
import { DurableObject } from 'cloudflare:workers'

interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> }
  REVOKED: DurableObjectNamespace<Revoked>
}

export class Revoked extends DurableObject {
  async has(id: string) {
    return (await this.ctx.storage.get(id)) !== undefined
  }
  async add(id: string) {
    await this.ctx.storage.put(id, Date.now())
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

async function idOfKey(key: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-512', new TextEncoder().encode(key)))
  return Array.from(h, (x) => x.toString(16).padStart(2, '0')).join('').slice(0, 12)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    const store = env.REVOKED.get(env.REVOKED.idFromName('all'))
    const m = url.pathname.match(/^\/api\/revoked\/([0-9a-f]{12})$/)
    if (m && req.method === 'GET') return json({ revoked: await store.has(m[1]) })
    if (url.pathname === '/api/revoke' && req.method === 'POST') {
      const body = (await req.json().catch(() => null)) as { key?: unknown } | null
      const key = body?.key
      if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) return json({ error: 'bad key' }, 400)
      const id = await idOfKey(key)
      await store.add(id)
      return json({ ok: true, id })
    }
    return json({ error: 'not found' }, 404)
  },
}
