import Link from 'next/link'

import { ComentariosCard } from '@/components/classisex/ComentariosCard'
import type { MemberAdDTO } from '@/lib/classisex/dto'
import type { Textos } from '@/lib/textos/areas'
import { juntarComPonto, TextoRico } from '@/components/TextoRico'

const EXCERPT = 180

const mediaBadge = (t: Textos<'classisex'>, fotos: number, videos: number) =>
  juntarComPonto([
    fotos === 1 ? <TextoRico valor={t.cardUmaFoto} linha /> : fotos > 1 ? <TextoRico valor={t.cardFotos} vars={{ n: fotos }} linha /> : null,
    videos === 1 ? <TextoRico valor={t.cardUmVideo} linha /> : videos > 1 ? <TextoRico valor={t.cardVideos} vars={{ n: videos }} linha /> : null,
  ])

/**
 * One ad in the members list (CLAS-01): cover photo (plain <img> through the protected route,
 * never the Next image optimizer: T-04-07) shown only when there is one, otherwise the card is text only.
 */
export function MemberAdCard({ ad, textos: t }: { ad: MemberAdDTO; textos: Textos<'classisex'> }) {
  const excerpt = ad.texto.length > EXCERPT ? `${ad.texto.slice(0, EXCERPT).trimEnd()}…` : ad.texto
  const titleId = `anuncio-${ad.id}`
  const cover = ad.fotos[0]
  const badge = mediaBadge(t, ad.fotos.length, ad.videos.length)
  return (
    <article aria-labelledby={titleId} className="group card-lift flex flex-col rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className={cover ? 'flex flex-col gap-4 sm:flex-row sm:gap-5' : ''}>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- private media (T-04-07)
          <img
            src={cover.miniatura}
            alt=""
            width={cover.thumbWidth ?? 480}
            height={cover.thumbHeight ?? 480}
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full rounded-lg object-cover sm:aspect-square sm:w-44 sm:shrink-0 md:w-56"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={titleId} className="type-heading transition-colors duration-[var(--duration-fast)] group-hover:text-accent">
            {ad.apelido} · {ad.euSou}
            {ad.cidade ? ` · ${ad.cidade}` : ''}
            {ad.idade ? <> · <TextoRico valor={t.idadeAnos} vars={{ idade: ad.idade }} linha /></> : null}
          </h2>
          {badge.length > 0 && <p className="type-label mt-1 text-muted">{badge}</p>}
          <p className="mt-2 whitespace-pre-line break-words text-body">{excerpt}</p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
            <p className="type-label text-muted"><TextoRico valor={t.cardPublicadoEm} vars={{ data: ad.publishedLabel }} linha /></p>
            <Link href={`/area-do-assinante/classisex/${ad.id}`} className="btn-secondary">
              <TextoRico valor={t.cardVerAnuncio} linha />
            </Link>
          </div>
        </div>
      </div>
      <ComentariosCard
        adId={ad.id}
        conversa={ad.conversa}
        total={ad.comentarios}
        href={`/area-do-assinante/classisex/${ad.id}#comentarios`}
        textos={t}
      />
    </article>
  )
}
