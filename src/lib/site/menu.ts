/**
 * Menu do site (quick menu-editavel, 2026-12-02): the header menu (desktop and phone) is data staff edit in the
 * panel, one list for visitors and one for logged-in subscribers. Pure module (no Payload, no Next): the original
 * menus (the defaults), the document → config conversion and its safety rules live here so they can be tested
 * without a database.
 */
import { pathForKey } from '../pages/keys'
import { textoParaRico, type TextoRico } from '../textos/rico'

/**
 * One entry of the header menu, as the components render it.
 * `key`: stable name of the item: the original items keep theirs (`festas`, `contos`...), new ones get `item-{id}`.
 * `exact`: active only on the exact path (e.g. /area-do-assinante).
 * `external`: opens another site in a new tab.
 * `semLink`: group title with no page of its own (only a button that opens the submenu).
 */
export type NavItem = {
  key: string
  href: string
  label: TextoRico
  children?: NavItem[]
  exact?: boolean
  external?: boolean
  semLink?: boolean
}

export type AcaoItem = 'pagina' | 'externo' | 'submenu'

/** One row of the menu as the panel stores it (also the shape of the defaults and of the migration's seed). */
export type ItemMenu = {
  /** Stable name of the original items; new items have none. */
  chave?: string
  rotulo: string
  acao: AcaoItem
  link?: string
  oculto?: boolean
  submenu?: ItemMenu[]
}

export const LINK_EXTERNO_PADRAO = {
  ativo: true,
  rotulo: 'Pornô grátis',
  url: 'https://www.redtube.com.br/',
} as const

export const VERSAO_ANTERIOR_URL = 'https://anterior.swingbrasilia.com.br/'

const pagina = (chave: string, rotulo: string, link: string, submenu?: ItemMenu[]): ItemMenu => ({
  chave,
  rotulo,
  acao: 'pagina',
  link,
  ...(submenu ? { submenu } : {}),
})

const quemSomos = (): ItemMenu =>
  pagina('quem-somos', 'Quem somos', pathForKey('quem-somos'), [
    pagina('normas', 'Normas', pathForKey('normas')),
    pagina('regras', 'Regras', pathForKey('regras')),
    pagina('dicas', 'Dicas', pathForKey('dicas')),
  ])

const galeria = (): ItemMenu =>
  pagina('galeria', 'Galeria', '/modelos', [
    pagina('galeria-profissionais', 'Profissionais', '/modelos?tipo=profissionais'),
    pagina('galeria-amadoras', 'Amadoras', '/modelos?tipo=amadoras'),
  ])

const versaoAnterior = (): ItemMenu => ({
  chave: 'versao-anterior',
  rotulo: 'Acessar versão anterior',
  acao: 'externo',
  link: VERSAO_ANTERIOR_URL,
})

/** The menu visitors saw before it became editable (UI-SPEC order, updated by every quick task since). */
export const MENU_PADRAO_VISITANTES: readonly ItemMenu[] = [
  pagina('festas', 'Festas', '/'),
  quemSomos(),
  pagina('espaco', 'Espaço', '/espaco'),
  galeria(),
  pagina('classisex', 'ClassiSex', '/classisex'),
  pagina('contos', 'Contos', '/contos'),
  pagina('dicas-hot', 'Dicas Hot', '/dicas-hot'),
  {
    chave: 'videos',
    rotulo: 'Vídeos',
    acao: 'submenu',
    submenu: [pagina('galeria-videos-amadores', 'Amadores', '/videos-amadores')],
  },
  pagina('contato', 'Contato', '/contato'),
  pagina('assine-ja', 'Assine Já', '/assine-ja'),
  pagina('area-do-assinante', 'Área do assinante', '/area-do-assinante'),
  versaoAnterior(),
]

/** The logged-in subscriber's menu: members pages, account entries, the external link inside Vídeos. */
export const MENU_PADRAO_ASSINANTES: readonly ItemMenu[] = [
  pagina('festas', 'Festas', '/'),
  quemSomos(),
  pagina('espaco', 'Espaço', '/espaco'),
  galeria(),
  pagina('classisex', 'ClassiSex', '/area-do-assinante/classisex'),
  pagina('contos', 'Contos', '/area-do-assinante/contos'),
  pagina('dicas-hot', 'Dicas Hot', '/area-do-assinante/dicas-hot'),
  pagina('contato', 'Contato', '/contato'),
  pagina('meus-anuncios', 'Meus anúncios', '/area-do-assinante/meus-anuncios'),
  pagina('minha-assinatura', 'Minha assinatura', '/area-do-assinante'),
  pagina('trocar-senha', 'Trocar senha', '/area-do-assinante/senha'),
  {
    chave: 'videos',
    rotulo: 'Vídeos',
    acao: 'submenu',
    submenu: [
      { chave: 'link-externo', rotulo: LINK_EXTERNO_PADRAO.rotulo, acao: 'externo', link: LINK_EXTERNO_PADRAO.url },
      pagina('galeria-videos-amadores', 'Amadores', '/videos-amadores'),
    ],
  },
  versaoAnterior(),
]

export type MenuConfig = {
  visitantes: NavItem[]
  assinantes: NavItem[]
  /** Keys hidden in the visitors' menu (+ 'promocao' when the home section is hidden): what the footer and the home sections obey. An array: the config goes through the Next data cache as JSON. */
  ocultos: string[]
}

/** http(s) addresses only, so a typo or `javascript:` can never become a menu link. */
export function urlExternaSegura(valor: unknown): string | null {
  if (typeof valor !== 'string') return null
  const url = valor.trim()
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

function temControle(texto: string): boolean {
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i)
    if (c < 32 || c === 127) return true
  }
  return false
}

/**
 * A page of this site: starts with a single `/`, no spaces, no backslash (`/\host` and `//host` leave the site),
 * no control characters. Returns the trimmed path, or null.
 */
export function caminhoInternoSeguro(valor: unknown): string | null {
  if (typeof valor !== 'string') return null
  const caminho = valor.trim()
  if (!/^\/(?![/\\])\S*$/.test(caminho) || caminho.includes('\\') || temControle(caminho)) return null
  return caminho
}

/** Same rules the panel checks when saving, applied again when reading (the stored value is untrusted). */
export function linkSeguro(acao: string, link: unknown): string | null {
  return acao === 'externo' ? urlExternaSegura(link) : caminhoInternoSeguro(link)
}

/** Message for the panel's validation; true when the link is fine (or not needed). */
export function validarLink(acao: unknown, link: unknown): true | string {
  if (acao === 'submenu') return true
  const a = acao === 'externo' ? 'externo' : 'pagina'
  if (typeof link !== 'string' || !link.trim()) return 'Informe o link do item.'
  if (linkSeguro(a, link)) return true
  return a === 'externo'
    ? 'Use o endereço completo do outro site, começando com https:// (ou http://).'
    : 'Use um caminho do próprio site, começando com uma barra. Exemplos: /espaco ou /modelos?tipo=amadoras.'
}

/** Rows as the global stores them (loose: whatever is in the database is untrusted). */
type LinhaDoc = {
  id?: string | number | null
  chave?: string | null
  rotulo?: string | null
  acao?: string | null
  link?: string | null
  oculto?: boolean | null
  submenu?: LinhaDoc[] | null
}

export type MenuDoc = {
  menuVisitantes?: LinhaDoc[] | null
  menuAssinantes?: LinhaDoc[] | null
  esconderPromocao?: boolean | null
}

type Contexto = { usadas: Set<string> }

function chaveDe(linha: LinhaDoc, caminho: string, ctx: Contexto): string {
  const propria = typeof linha.chave === 'string' ? linha.chave.trim() : ''
  // a duplicated row keeps its hidden `chave`: only the first one is the original item
  let chave = propria && !ctx.usadas.has(propria) ? propria : `item-${linha.id ?? caminho}`
  while (ctx.usadas.has(chave)) chave += '_'
  ctx.usadas.add(chave)
  return chave
}

type Convertida = { item: NavItem; oculto: boolean; filhosOcultos: string[] }

function converter(linha: LinhaDoc, caminho: string, ctx: Contexto, nivel: 1 | 2): Convertida | null {
  const rotulo = typeof linha.rotulo === 'string' ? linha.rotulo.trim() : ''
  if (!rotulo) return null
  const acao = linha.acao === 'externo' || linha.acao === 'submenu' ? linha.acao : 'pagina'
  if (acao === 'submenu' && nivel === 2) return null
  const href = acao === 'submenu' ? '#' : linkSeguro(acao, linha.link)
  if (!href) return null
  const item: NavItem = { key: chaveDe(linha, caminho, ctx), href, label: textoParaRico(rotulo) }
  if (acao === 'externo') item.external = true
  if (acao === 'submenu') item.semLink = true
  const resultado: Convertida = { item, oculto: linha.oculto === true, filhosOcultos: [] }
  // an external link never opens a submenu
  if (nivel === 1 && acao !== 'externo' && Array.isArray(linha.submenu)) {
    const filhos = linha.submenu
      .map((filha, i) => converter(filha, `${caminho}-${i}`, ctx, 2))
      .filter((f): f is Convertida => f !== null)
    const visiveis = filhos.filter((f) => !f.oculto).map((f) => f.item)
    if (visiveis.length) item.children = visiveis
    resultado.filhosOcultos = filhos.filter((f) => f.oculto).map((f) => f.item.key)
  }
  return resultado
}

type Convertido = { itens: NavItem[]; ocultos: string[] }

function converterLista(linhas: readonly LinhaDoc[]): Convertido {
  const ctx: Contexto = { usadas: new Set() }
  const itens: NavItem[] = []
  const ocultos: string[] = []
  linhas.forEach((linha, i) => {
    const r = converter(linha, String(i), ctx, 1)
    if (!r) return
    // hidden children (or the children of a hidden parent) still count in `ocultos`: the footer and the home look keys up there
    ocultos.push(...r.filhosOcultos)
    if (r.oculto) {
      ocultos.push(r.item.key, ...(r.item.children ?? []).map((c) => c.key))
      return
    }
    // a group with no visible child has nothing to open
    if (r.item.semLink && !r.item.children?.length) return
    itens.push(r.item)
  })
  // a page that is also the start of other top-level pages stays active only on its own path
  const hrefs = itens.filter((i) => !i.external && !i.semLink).map((i) => i.href)
  for (const item of itens) {
    if (item.external || item.semLink || item.href === '/' || /[?#]/.test(item.href)) continue
    if (hrefs.some((h) => h.startsWith(`${item.href}/`))) item.exact = true
  }
  return { itens, ocultos }
}

function linhasDoPadrao(padrao: readonly ItemMenu[]): LinhaDoc[] {
  return padrao as unknown as LinhaDoc[]
}

/**
 * Global document → config. An empty or missing list means the original menu: the site is never left without one.
 * Hidden rows, rows without a text, and links that are not safe (`javascript:`, `//host`...) are dropped.
 */
export function toMenuConfig(doc: MenuDoc | null | undefined): MenuConfig {
  const visitantes = converterLista(
    Array.isArray(doc?.menuVisitantes) && doc.menuVisitantes.length ? doc.menuVisitantes : linhasDoPadrao(MENU_PADRAO_VISITANTES),
  )
  const assinantes = converterLista(
    Array.isArray(doc?.menuAssinantes) && doc.menuAssinantes.length ? doc.menuAssinantes : linhasDoPadrao(MENU_PADRAO_ASSINANTES),
  )
  const ocultos = [...visitantes.ocultos]
  if (doc?.esconderPromocao === true) ocultos.push('promocao')
  return { visitantes: visitantes.itens, assinantes: assinantes.itens, ocultos }
}

/** Nothing hidden and the original menus: also the answer when the database is unreachable. */
export const MENU_VAZIO: MenuConfig = toMenuConfig(null)

/** Hidden by its own key (the inheritance from a hidden parent is already resolved in `toMenuConfig`). */
export function estaOculto(key: string, ocultos: readonly string[]): boolean {
  return ocultos.includes(key)
}

/** An item (top level or inside a submenu) of a menu by its stable key. */
export function acharItem(items: readonly NavItem[], key: string): NavItem | undefined {
  for (const item of items) {
    if (item.key === key) return item
    const filho = item.children?.find((c) => c.key === key)
    if (filho) return filho
  }
  return undefined
}
