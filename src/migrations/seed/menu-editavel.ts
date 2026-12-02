/**
 * Seed of the editable menu (migration 20261202_120000_menu_editavel): turns what the site showed before (the fixed
 * menus, the labels staff edited in Textos do site, the items hidden in Menu do site, the external link) into rows of
 * the new lists, so the site looks the same after the deploy. Pure and frozen: a migration must not change when
 * src/lib/site/menu.ts or src/lib/textos/rico.ts do, so the original menus and the converters are copied here.
 */
import crypto from 'node:crypto'

export type AcaoSeed = 'pagina' | 'externo' | 'submenu'

export type ItemSeed = {
  chave: string
  rotulo: string
  acao: AcaoSeed
  link?: string
  oculto: boolean
  submenu?: ItemSeed[]
}

/** The old fixed external link ("Pornô grátis") and the link to the previous site. */
export const LINK_EXTERNO_ORIGINAL = { ativo: true, rotulo: 'Pornô grátis', url: 'https://www.redtube.com.br/' } as const
const VERSAO_ANTERIOR_URL = 'https://anterior.swingbrasilia.com.br/'

/** Textos do site → Geral columns that held each item's label (jsonb editors), by item key. */
export const COLUNA_DO_ROTULO: Record<string, string> = {
  festas: 'menu_festas',
  'quem-somos': 'menu_quem_somos',
  normas: 'menu_normas',
  regras: 'menu_regras',
  dicas: 'menu_dicas',
  espaco: 'menu_espaco',
  galeria: 'menu_galeria',
  'galeria-profissionais': 'menu_galeria_profissionais',
  'galeria-amadoras': 'menu_galeria_amadoras',
  videos: 'menu_videos',
  'galeria-videos-amadores': 'menu_galeria_videos_amadores',
  classisex: 'menu_classisex',
  contos: 'menu_contos',
  'dicas-hot': 'menu_dicas_hot',
  contato: 'menu_contato',
  'assine-ja': 'menu_assine_ja',
  'area-do-assinante': 'menu_area_assinante',
  'meus-anuncios': 'menu_meus_anuncios',
  'minha-assinatura': 'menu_minha_assinatura',
  'trocar-senha': 'menu_trocar_senha',
}

const pg = (chave: string, rotulo: string, link: string, submenu?: ItemSeed[]): ItemSeed => ({
  chave,
  rotulo,
  acao: 'pagina',
  link,
  oculto: false,
  ...(submenu ? { submenu } : {}),
})

const quemSomos = (): ItemSeed =>
  pg('quem-somos', 'Quem somos', '/quem-somos', [
    pg('normas', 'Normas', '/quem-somos/normas'),
    pg('regras', 'Regras', '/quem-somos/regras'),
    pg('dicas', 'Dicas', '/quem-somos/dicas'),
  ])

const galeria = (): ItemSeed =>
  pg('galeria', 'Galeria', '/modelos', [
    pg('galeria-profissionais', 'Profissionais', '/modelos?tipo=profissionais'),
    pg('galeria-amadoras', 'Amadoras', '/modelos?tipo=amadoras'),
  ])

const versaoAnterior = (): ItemSeed => ({
  chave: 'versao-anterior',
  rotulo: 'Acessar versão anterior',
  acao: 'externo',
  link: VERSAO_ANTERIOR_URL,
  oculto: false,
})

function menuVisitantes(): ItemSeed[] {
  return [
    pg('festas', 'Festas', '/'),
    quemSomos(),
    pg('espaco', 'Espaço', '/espaco'),
    galeria(),
    pg('classisex', 'ClassiSex', '/classisex'),
    pg('contos', 'Contos', '/contos'),
    pg('dicas-hot', 'Dicas Hot', '/dicas-hot'),
    {
      chave: 'videos',
      rotulo: 'Vídeos',
      acao: 'submenu',
      oculto: false,
      submenu: [pg('galeria-videos-amadores', 'Amadores', '/videos-amadores')],
    },
    pg('contato', 'Contato', '/contato'),
    pg('assine-ja', 'Assine Já', '/assine-ja'),
    pg('area-do-assinante', 'Área do assinante', '/area-do-assinante'),
    versaoAnterior(),
  ]
}

function menuAssinantes(externo: ItemSeed): ItemSeed[] {
  return [
    pg('festas', 'Festas', '/'),
    quemSomos(),
    pg('espaco', 'Espaço', '/espaco'),
    galeria(),
    pg('classisex', 'ClassiSex', '/area-do-assinante/classisex'),
    pg('contos', 'Contos', '/area-do-assinante/contos'),
    pg('dicas-hot', 'Dicas Hot', '/area-do-assinante/dicas-hot'),
    pg('contato', 'Contato', '/contato'),
    pg('meus-anuncios', 'Meus anúncios', '/area-do-assinante/meus-anuncios'),
    pg('minha-assinatura', 'Minha assinatura', '/area-do-assinante'),
    pg('trocar-senha', 'Trocar senha', '/area-do-assinante/senha'),
    {
      chave: 'videos',
      rotulo: 'Vídeos',
      acao: 'submenu',
      oculto: false,
      submenu: [externo, pg('galeria-videos-amadores', 'Amadores', '/videos-amadores')],
    },
    versaoAnterior(),
  ]
}

// ---- converters (frozen copies of src/lib/textos/rico.ts and urlExternaSegura) ----
type No = Record<string, unknown>
const ehObjeto = (valor: unknown): valor is No => typeof valor === 'object' && valor !== null
const filhos = (no: unknown): No[] => (ehObjeto(no) && Array.isArray(no.children) ? no.children.filter(ehObjeto) : [])

function textoDoNo(no: No): string {
  if (no.type === 'text') return typeof no.text === 'string' ? no.text : ''
  if (no.type === 'linebreak') return '\n'
  return filhos(no).map(textoDoNo).join('')
}

/** One-line plain text of a stored editor state; '' when there is no visible text (then the original label stays). */
export function rotuloDoEditor(valor: unknown): string {
  if (!ehObjeto(valor)) return ''
  return filhos(valor.root)
    .map((bloco) => (bloco.type === 'list' ? filhos(bloco).map(textoDoNo).join('\n') : textoDoNo(bloco)))
    .filter((bloco) => bloco.trim() !== '')
    .join('\n\n')
    .replace(/\s*\n\s*/g, ' ')
    .trim()
}

function urlSegura(valor: unknown): string | null {
  if (typeof valor !== 'string' || !valor.trim()) return null
  try {
    const u = new URL(valor.trim())
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

export type EntradaSeed = {
  /** Labels staff set in Textos do site, plain text by item key (missing or empty = the original label). */
  rotulos: Record<string, string | undefined>
  /** Keys of the old "Itens escondidos" (any unknown key is ignored). */
  ocultos: readonly string[]
  /** The old external-link group; null when the global was never saved (then the original, active). */
  linkExterno: { ativo?: boolean | null; rotulo?: string | null; url?: string | null } | null
}

export type SaidaSeed = { visitantes: ItemSeed[]; assinantes: ItemSeed[]; esconderPromocao: boolean }

/** The two menus as they looked before the deploy, with the staff's edits. */
export function montarMenus(entrada: EntradaSeed): SaidaSeed {
  const le = entrada.linkExterno
  const ativo = le?.ativo ?? LINK_EXTERNO_ORIGINAL.ativo
  const urlGravada = le?.url?.trim() ? le.url : LINK_EXTERNO_ORIGINAL.url
  const url = urlSegura(urlGravada)
  const externo: ItemSeed = {
    chave: 'link-externo',
    rotulo: le?.rotulo?.trim() || LINK_EXTERNO_ORIGINAL.rotulo,
    acao: 'externo',
    // an address that is not http(s) was never shown: it stays out, the original address waits there, hidden
    link: url ?? LINK_EXTERNO_ORIGINAL.url,
    oculto: !ativo || !url,
  }
  const aplicar = (itens: ItemSeed[]): ItemSeed[] =>
    itens.map((item) => {
      const rotulo = entrada.rotulos[item.chave]?.trim()
      const resultado: ItemSeed = {
        ...item,
        rotulo: rotulo || item.rotulo,
        oculto: item.oculto || entrada.ocultos.includes(item.chave),
      }
      if (item.submenu) resultado.submenu = aplicar(item.submenu)
      return resultado
    })
  return {
    visitantes: aplicar(menuVisitantes()),
    assinantes: aplicar(menuAssinantes(externo)),
    esconderPromocao: entrada.ocultos.includes('promocao'),
  }
}

export type LinhaSql = {
  id: string
  ordem: number
  /** id of the parent row (top-level rows: null; the global's id goes in separately). */
  pai: string | null
  chave: string
  rotulo: string
  acao: AcaoSeed
  link: string | null
  oculto: boolean
}

export type LinhasSeed = { itens: LinhaSql[]; subitens: LinhaSql[] }

/** Flattens a tree into the rows of the two array tables (ids as Payload makes them: 24 hex characters). */
export function achatar(
  itens: readonly ItemSeed[],
  gerarId: () => string = () => crypto.randomBytes(12).toString('hex'),
): LinhasSeed {
  const saida: LinhasSeed = { itens: [], subitens: [] }
  itens.forEach((item, i) => {
    const id = gerarId()
    const base = { chave: item.chave, rotulo: item.rotulo, acao: item.acao, link: item.link ?? null, oculto: item.oculto }
    saida.itens.push({ id, ordem: i + 1, pai: null, ...base })
    item.submenu?.forEach((filho, j) => {
      saida.subitens.push({
        id: gerarId(),
        ordem: j + 1,
        pai: id,
        chave: filho.chave,
        rotulo: filho.rotulo,
        acao: filho.acao,
        link: filho.link ?? null,
        oculto: filho.oculto,
      })
    })
  })
  return saida
}
