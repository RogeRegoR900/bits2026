import { isRouteErrorResponse, useRouteError } from 'react-router'

/** Adreça que no existeix o error inesperat: en català i amb una sortida, en lloc de la pàgina del router. */
export function ErrorPage() {
  const error = useRouteError()
  // Sense error vol dir que hem arribat aquí per la ruta «*».
  const notFound = !error || (isRouteErrorResponse(error) && error.status === 404)
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-5 text-center">
      <img src="/sun.svg" alt="" className="size-24" />
      <h1 className="text-2xl font-bold text-ink">{notFound ? 'Aquesta pàgina no existeix' : 'Alguna cosa ha fallat'}</h1>
      <p className="text-body text-muted">{notFound ? 'L’adreça no porta enlloc.' : 'Les teves dades són al mòbil i no s’han perdut.'}</p>
      {/* Enllaç normal, no del router: recarrega l'app des de zero. */}
      <a href="/" className="mt-2 flex min-h-14 w-full items-center justify-center rounded-full bg-primary text-title font-bold text-surface">
        Torna a l’inici
      </a>
    </main>
  )
}
