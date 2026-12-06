import Link from 'next/link'

import { CONVERSA_NA_AREA_ABERTA } from '@/lib/classisex/comentarios/rules'
import type { PublicAdDTO } from '@/lib/classisex/dto'
import type { Textos } from '@/lib/textos/areas'
import { ComentariosCard } from '@/components/classisex/ComentariosCard'
import { TextoRico } from '@/components/TextoRico'

/**
 * One ad in the open view (visitors and free accounts; PREV-01, revisão 2026-10-22): apelido, tipo,
 * city and the whole text with the contacts already removed on the server, a single sharp cover photo
 * (/classisex/previa/…, plain <img>), the call to subscribe and a locked "Comente" (same on every
 * card). No video, contact or author.
 */
export function PublicAdCard({ ad, textos: t }: { ad: PublicAdDTO; textos: Textos<'classisex'> }) {
  const titleId = `previa-${ad.id}`
  return (
    <article aria-labelledby={titleId} className="group card-lift flex flex-col rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className={ad.foto ? 'flex flex-col gap-4 sm:flex-row sm:gap-5' : ''}>
        {ad.foto && (
          // eslint-disable-next-line @next/next/no-img-element -- cover card, served as is
          <img
            src={ad.foto.previewUrl}
            alt="Foto do anúncio"
            width={480}
            height={360}
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full rounded-lg object-cover sm:aspect-square sm:w-44 sm:shrink-0 md:w-56"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={titleId} className="type-heading transition-colors duration-[var(--duration-fast)] group-hover:text-accent">
            {ad.apelido}
          </h2>
          <p className="type-label mt-1 text-muted">
            {ad.euSou}
            {ad.cidade ? ` · ${ad.cidade}` : ''}
          </p>
          {ad.texto && <p className="mt-3 whitespace-pre-line break-words text-body">{ad.texto}</p>}
          <div className="mt-auto flex flex-col gap-2 pt-4 sm:flex-row sm:flex-wrap sm:items-center">
            <Link href="/assine-ja" className="btn-primary text-center">
              <TextoRico valor={t.cardPublicoAssine} linha />
            </Link>
            {/* Locked on EVERY card, whoever pays: nothing here says which advertisers are subscribers (I-1, T-RP-05) */}
            <Link
              href="/assine-ja"
              aria-label="Comente: só para assinantes"
              className="btn-secondary inline-flex items-center justify-center gap-2"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              <TextoRico valor={t.cardEnviarRecado} linha />
            </Link>
          </div>
          <p className="type-label mt-2 text-muted"><TextoRico valor={t.cardRecadosNota} linha /></p>
        </div>
      </div>
      {CONVERSA_NA_AREA_ABERTA && (
        <ComentariosCard
          adId={ad.id}
          conversa={ad.conversa}
          total={ad.comentarios}
          href={`/classisex/anuncio/${ad.id}#comentarios`}
          textos={t}
        />
      )}
    </article>
  )
}
