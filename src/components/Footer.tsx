import Link from 'next/link'

import { ExternalLink } from '@/components/ExternalLink'
import { WhatsAppIcon } from '@/components/icons'
import { pathForKey } from '@/lib/pages/keys'
import { type ContactDTO, instagramUrl, telUrl, whatsappUrl } from '@/lib/site/contact'
import { acharItem } from '@/lib/site/menu'
import { getMenuConfig } from '@/lib/site/menu-queries'
import { getContact } from '@/lib/site/queries'
import { getTextos } from '@/lib/textos/queries'
import { TextoRico } from '@/components/TextoRico'

/** Items of the visitors' menu the footer repeats, in this order (Legal links are not menu items). */
const RODAPE_CHAVES = [
  'festas',
  'quem-somos',
  'normas',
  'regras',
  'dicas',
  'espaco',
  'galeria',
  'classisex',
  'contos',
  'dicas-hot',
  'contato',
  'assine-ja',
  'area-do-assinante',
]

const linkClass = 'type-label inline-flex min-h-11 items-center text-muted hover:text-text'

async function loadContact(): Promise<ContactDTO | null> {
  try {
    return await getContact()
  } catch {
    // No database (e.g. build-time prerender of the 404 page): footer without contacts
    return null
  }
}

/** `key`: the menu item name staff can hide in "Menu do site" (Legal links have none). */
type FooterLink = { href: string; label: React.ReactNode; key?: string }

function Group({ id, title, children }: { id: string; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="type-eyebrow text-text">
        {title}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

/** `columns`: flows the links in CSS columns (2 on the phone, 3 from lg), read top to bottom. */
function LinkList({ links, columns = false }: { links: FooterLink[]; columns?: boolean }) {
  return (
    <ul className={columns ? 'columns-2 gap-x-6 lg:columns-3' : undefined}>
      {links.map((l) => (
        <li key={l.href} className={columns ? 'break-inside-avoid' : undefined}>
          <Link href={l.href} className={linkClass}>
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Site footer (UI-SPEC Global — Footer): Contato · Navegue · Legal + the 18+ line.
 * Navegue is the wide block (2 columns on the phone, 3 on desktop) so the 13 links do not stack. */
export async function Footer() {
  const year = new Date().getFullYear()
  const contact = await loadContact()
  const [t, menu] = await Promise.all([getTextos('geral'), getMenuConfig()])
  const instagram = instagramUrl(contact?.instagram)
  // Fixed list and order; text and link come from the item with the same key in the visitors' menu ("Menu do site"),
  // so renaming it there renames it here. Gone when the item was deleted or hidden there.
  const navigate: FooterLink[] = RODAPE_CHAVES.flatMap((key) => {
    const item = acharItem(menu.visitantes, key)
    return item && !item.external && !item.semLink ? [{ key, href: item.href, label: <TextoRico valor={item.label} linha /> }] : []
  })
  const legal: FooterLink[] = [
    { href: pathForKey('termos'), label: <TextoRico valor={t.rodapeTermos} linha /> },
    { href: pathForKey('privacidade'), label: <TextoRico valor={t.rodapePrivacidade} linha /> },
  ]

  return (
    <footer className="mt-16 border-t border-line bg-bg">
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] lg:px-8">
        {contact && (
          <Group id="rodape-contato" title={<TextoRico valor={t.rodapeContatoTitulo} linha />}>
            <address className="type-label not-italic text-muted">
              <span className="block">{contact.addressLine}</span>
              <span className="block">{contact.addressDetail}</span>
            </address>
            <ul className="mt-2">
              <li>
                <ExternalLink
                  href={whatsappUrl(contact.whatsapp)}
                  className="type-label inline-flex min-h-11 items-center gap-2 text-accent underline-offset-4 hover:underline"
                >
                  <WhatsAppIcon />
                  <TextoRico valor={t.rodapeWhatsapp} linha />
                </ExternalLink>
              </li>
              {contact.phone && (
                <li>
                  <a href={telUrl(contact.whatsapp)} className={linkClass}>
                    <span className="sr-only">Telefone: </span>
                    {contact.phone}
                  </a>
                </li>
              )}
              {contact.email && (
                <li>
                  <a href={`mailto:${contact.email}`} className={linkClass}>
                    <span className="sr-only">E-mail: </span>
                    {contact.email}
                  </a>
                </li>
              )}
              {instagram && (
                <li>
                  <ExternalLink href={instagram} className={linkClass}>
                    <TextoRico valor={t.rodapeInstagram} vars={{ usuario: contact.instagram ?? '' }} linha />
                  </ExternalLink>
                </li>
              )}
            </ul>
          </Group>
        )}
        <nav aria-label="Rodapé" className="contents">
          <Group id="rodape-navegue" title={<TextoRico valor={t.rodapeNavegueTitulo} linha />}>
            <LinkList links={navigate} columns />
          </Group>
          <Group id="rodape-legal" title={<TextoRico valor={t.rodapeLegalTitulo} linha />}>
            <LinkList links={legal} />
          </Group>
        </nav>
      </div>
      <p className="type-label mx-auto max-w-[1200px] px-4 py-8 text-muted lg:px-8">
        <TextoRico valor={t.rodapeCopyright} vars={{ ano: year }} linha />
      </p>
    </footer>
  )
}
