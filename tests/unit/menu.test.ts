import { describe, expect, it } from 'vitest'

import { achatar, montarMenus, rotuloDoEditor } from '../../src/migrations/seed/menu-editavel'
import {
  acharItem,
  caminhoInternoSeguro,
  estaOculto,
  MENU_PADRAO_ASSINANTES,
  MENU_PADRAO_VISITANTES,
  MENU_VAZIO,
  toMenuConfig,
  urlExternaSegura,
  validarLink,
  type NavItem,
} from '../../src/lib/site/menu'
import { getMemberNavItems, getNavItems } from '../../src/lib/site/nav'
import { textoPuro, textoParaRico } from '../../src/lib/textos/rico'

/** Plain view of a menu: the label as text, and only the flags that are set (what a visitor can tell apart). */
type Plano = { key: string; href: string; label: string; exact?: true; external?: true; semLink?: true; children?: Plano[] }
function plano(items: NavItem[]): Plano[] {
  return items.map((i) => ({
    key: i.key,
    href: i.href,
    label: textoPuro(i.label),
    ...(i.exact ? { exact: true as const } : {}),
    ...(i.external ? { external: true as const } : {}),
    ...(i.semLink ? { semLink: true as const } : {}),
    ...(i.children ? { children: plano(i.children) } : {}),
  }))
}
const p = (key: string, label: string, href: string, extra: Partial<Plano> = {}): Plano => ({ key, href, label, ...extra })

const QUEM_SOMOS = p('quem-somos', 'Quem somos', '/quem-somos', {
  children: [
    p('normas', 'Normas', '/quem-somos/normas'),
    p('regras', 'Regras', '/quem-somos/regras'),
    p('dicas', 'Dicas', '/quem-somos/dicas'),
  ],
})
const GALERIA = p('galeria', 'Galeria', '/modelos', {
  children: [
    p('galeria-profissionais', 'Profissionais', '/modelos?tipo=profissionais'),
    p('galeria-amadoras', 'Amadoras', '/modelos?tipo=amadoras'),
  ],
})
const VERSAO_ANTERIOR = p('versao-anterior', 'Acessar versão anterior', 'https://anterior.swingbrasilia.com.br/', { external: true })

// Copied from the fixed trees of src/lib/site/nav.ts (+ VERSAO_ANTERIOR_ITEM from Header.tsx) before they became data:
// the site must look the same after the editable menu ships.
const ESPERADO_VISITANTES: Plano[] = [
  p('festas', 'Festas', '/'),
  QUEM_SOMOS,
  p('espaco', 'Espaço', '/espaco'),
  GALERIA,
  p('classisex', 'ClassiSex', '/classisex'),
  p('contos', 'Contos', '/contos'),
  p('dicas-hot', 'Dicas Hot', '/dicas-hot'),
  p('videos', 'Vídeos', '#', { semLink: true, children: [p('galeria-videos-amadores', 'Amadores', '/videos-amadores')] }),
  p('contato', 'Contato', '/contato'),
  p('assine-ja', 'Assine Já', '/assine-ja'),
  p('area-do-assinante', 'Área do assinante', '/area-do-assinante'),
  VERSAO_ANTERIOR,
]
const ESPERADO_ASSINANTES: Plano[] = [
  p('festas', 'Festas', '/'),
  QUEM_SOMOS,
  p('espaco', 'Espaço', '/espaco'),
  GALERIA,
  p('classisex', 'ClassiSex', '/area-do-assinante/classisex'),
  p('contos', 'Contos', '/area-do-assinante/contos'),
  p('dicas-hot', 'Dicas Hot', '/area-do-assinante/dicas-hot'),
  p('contato', 'Contato', '/contato'),
  p('meus-anuncios', 'Meus anúncios', '/area-do-assinante/meus-anuncios'),
  p('minha-assinatura', 'Minha assinatura', '/area-do-assinante', { exact: true }),
  p('trocar-senha', 'Trocar senha', '/area-do-assinante/senha'),
  p('videos', 'Vídeos', '#', {
    semLink: true,
    children: [
      p('link-externo', 'Pornô grátis', 'https://www.redtube.com.br/', { external: true }),
      p('galeria-videos-amadores', 'Amadores', '/videos-amadores'),
    ],
  }),
  VERSAO_ANTERIOR,
]

const keys = (items: NavItem[]) => items.flatMap((i) => [i.key, ...(i.children ?? []).map((c) => c.key)])

describe('Menu editável: os menus de antes são os dados iniciais', () => {
  it('sem nada salvo, o menu dos visitantes é exatamente o de antes', () => {
    expect(plano(getNavItems(toMenuConfig(null)))).toEqual(ESPERADO_VISITANTES)
  })

  it('sem nada salvo, o menu dos assinantes é exatamente o de antes', () => {
    expect(plano(getMemberNavItems(toMenuConfig(null)))).toEqual(ESPERADO_ASSINANTES)
  })

  it('listas vazias ou ausentes caem no padrão; sem banco (MENU_VAZIO) também; nada escondido', () => {
    for (const doc of [undefined, {}, { menuVisitantes: [], menuAssinantes: [] }, { menuVisitantes: null }]) {
      const cfg = toMenuConfig(doc)
      expect(plano(cfg.visitantes), JSON.stringify(doc)).toEqual(ESPERADO_VISITANTES)
      expect(plano(cfg.assinantes)).toEqual(ESPERADO_ASSINANTES)
      expect(cfg.ocultos).toEqual([])
    }
    expect(plano(MENU_VAZIO.visitantes)).toEqual(ESPERADO_VISITANTES)
    expect(MENU_VAZIO.ocultos).toEqual([])
  })

  it('o padrão como linhas do painel (id, sem rótulo extra) dá o mesmo resultado', () => {
    const doc = { menuVisitantes: structuredClone(MENU_PADRAO_VISITANTES) as never, menuAssinantes: structuredClone(MENU_PADRAO_ASSINANTES) as never }
    const cfg = toMenuConfig(doc)
    expect(plano(cfg.visitantes)).toEqual(ESPERADO_VISITANTES)
    expect(plano(cfg.assinantes)).toEqual(ESPERADO_ASSINANTES)
  })

  it('o link externo só existe no menu dos assinantes; nunca no dos visitantes', () => {
    const cfg = toMenuConfig(null)
    expect(JSON.stringify(cfg.visitantes)).not.toContain('redtube')
    expect(keys(cfg.visitantes)).not.toContain('link-externo')
    expect(acharItem(cfg.assinantes, 'link-externo')).toMatchObject({ external: true, href: 'https://www.redtube.com.br/' })
  })
})

const linha = (rotulo: string, extra: Record<string, unknown> = {}) => ({ rotulo, acao: 'pagina', link: `/${rotulo.toLowerCase()}`, ...extra })

describe('Menu editável: o que a equipe pode fazer', () => {
  it('renomeia (a chave e o link continuam)', () => {
    const doc = { menuVisitantes: [{ ...(MENU_PADRAO_VISITANTES[0] as object), rotulo: 'Agenda' }] }
    const [item] = toMenuConfig(doc as never).visitantes
    expect(item).toMatchObject({ key: 'festas', href: '/' })
    expect(textoPuro(item.label)).toBe('Agenda')
  })

  it('reordena e cria item novo, com e sem submenu, com chave estável do id', () => {
    const doc = {
      menuVisitantes: [
        linha('Segundo', { id: 'b' }),
        linha('Primeiro', {
          id: 'a',
          submenu: [
            { id: 'c', rotulo: 'Filho', acao: 'pagina', link: '/filho' },
            { id: 'd', rotulo: 'Outro site', acao: 'externo', link: 'https://exemplo.com.br/x' },
          ],
        }),
      ],
    }
    const { visitantes } = toMenuConfig(doc as never)
    expect(plano(visitantes)).toEqual([
      p('item-b', 'Segundo', '/segundo'),
      p('item-a', 'Primeiro', '/primeiro', {
        children: [p('item-c', 'Filho', '/filho'), p('item-d', 'Outro site', 'https://exemplo.com.br/x', { external: true })],
      }),
    ])
  })

  it('"só abre o submenu" vira grupo sem link; sem filho visível o grupo some', () => {
    const grupo = (submenu: unknown[]) => ({ menuVisitantes: [linha('Contato'), { rotulo: 'Grupo', acao: 'submenu', submenu }] })
    const filho = { rotulo: 'Dentro', acao: 'pagina', link: '/dentro' }
    expect(plano(toMenuConfig(grupo([filho]) as never).visitantes)[1]).toMatchObject({ label: 'Grupo', semLink: true, href: '#' })
    expect(toMenuConfig(grupo([]) as never).visitantes.map((i) => i.key)).toEqual(['item-0'])
    expect(toMenuConfig(grupo([{ ...filho, oculto: true }]) as never).visitantes).toHaveLength(1)
  })

  it('esconder um item o tira do menu e o põe em ocultos; esconder o pai leva os filhos', () => {
    const base = structuredClone(MENU_PADRAO_VISITANTES) as unknown as { chave: string; oculto?: boolean }[]
    const esconder = (...chaves: string[]) => ({
      menuVisitantes: base.map((i) => ({ ...i, oculto: chaves.includes(i.chave) })),
    })
    const semEspaco = toMenuConfig(esconder('espaco', 'contos') as never)
    expect(keys(semEspaco.visitantes)).not.toContain('espaco')
    expect(keys(semEspaco.visitantes)).toContain('contato')
    expect(semEspaco.ocultos).toEqual(['espaco', 'contos'])
    const semQuem = toMenuConfig(esconder('quem-somos') as never)
    expect(keys(semQuem.visitantes)).not.toContain('normas')
    expect(semQuem.ocultos).toEqual(['quem-somos', 'normas', 'regras', 'dicas'])
    const filhoEscondido = toMenuConfig({
      menuVisitantes: [{ ...(MENU_PADRAO_VISITANTES[1] as object), submenu: [{ ...(MENU_PADRAO_VISITANTES[1].submenu![1] as object), oculto: true }, MENU_PADRAO_VISITANTES[1].submenu![0]] }],
    } as never)
    expect(keys(filhoEscondido.visitantes)).toEqual(['quem-somos', 'normas'])
    expect(filhoEscondido.ocultos).toEqual(['regras'])
    expect(estaOculto('regras', filhoEscondido.ocultos)).toBe(true)
    expect(estaOculto('normas', filhoEscondido.ocultos)).toBe(false)
  })

  it('apagar um item NÃO esconde a seção da home; esconder sim. A promoção tem caixa própria', () => {
    const semClassisex = (MENU_PADRAO_VISITANTES as unknown as { chave: string }[]).filter((i) => i.chave !== 'classisex')
    expect(toMenuConfig({ menuVisitantes: semClassisex } as never).ocultos).toEqual([])
    expect(toMenuConfig({ esconderPromocao: true }).ocultos).toEqual(['promocao'])
    expect(estaOculto('promocao', toMenuConfig({ esconderPromocao: true }).ocultos)).toBe(true)
    expect(toMenuConfig({ esconderPromocao: false }).ocultos).toEqual([])
  })

  it('ignora linhas escondidas e sem texto; escondidos só no menu dos assinantes não mexem em ocultos', () => {
    const cfg = toMenuConfig({
      menuVisitantes: [linha('A'), { rotulo: '   ', acao: 'pagina', link: '/x' }, { rotulo: '', acao: 'pagina', link: '/y' }],
      menuAssinantes: [linha('B', { oculto: true, chave: 'contos' }), linha('C')],
    } as never)
    expect(cfg.visitantes.map((i) => textoPuro(i.label))).toEqual(['A'])
    expect(cfg.assinantes.map((i) => textoPuro(i.label))).toEqual(['C'])
    expect(cfg.ocultos).toEqual([])
  })

  it('"exact": só quando outro item do mesmo menu começa com o link dele', () => {
    const cfg = toMenuConfig({
      menuVisitantes: [
        { rotulo: 'Início', acao: 'pagina', link: '/' },
        { rotulo: 'Conta', acao: 'pagina', link: '/conta' },
        { rotulo: 'Senha', acao: 'pagina', link: '/conta/senha' },
        { rotulo: 'Modelos', acao: 'pagina', link: '/modelos?tipo=x' },
        { rotulo: 'Fora', acao: 'externo', link: 'https://exemplo.com/conta/x' },
      ],
    } as never)
    expect(cfg.visitantes.map((i) => !!i.exact)).toEqual([false, true, false, false, false])
  })

  it('chaves repetidas (linha duplicada no painel) ficam únicas; só a primeira é o item original', () => {
    const cfg = toMenuConfig({
      menuVisitantes: [linha('A', { chave: 'espaco', id: '1' }), linha('B', { chave: 'espaco', id: '2' }), linha('C', { chave: 'espaco', id: '3', oculto: true })],
    } as never)
    expect(cfg.visitantes.map((i) => i.key)).toEqual(['espaco', 'item-2'])
    expect(new Set(keys(cfg.visitantes)).size).toBe(2)
    expect(cfg.ocultos).toEqual(['item-3'])
  })

  it('um link externo não abre submenu', () => {
    const cfg = toMenuConfig({ menuVisitantes: [{ rotulo: 'X', acao: 'externo', link: 'https://exemplo.com', submenu: [{ rotulo: 'Y', acao: 'pagina', link: '/y' }] }] } as never)
    expect(cfg.visitantes[0].children).toBeUndefined()
  })
})

describe('Menu editável: links inseguros nunca chegam ao site', () => {
  const RUINS_PAGINA = ['javascript:alert(1)', '//evil.com', '//evil.com/x', '/\\evil.com', '\\\\evil.com', 'espaco', 'https://exemplo.com', '/com espaco', '/x\ny', 'data:text/html,x', '', '   ', null, 5, '/a\\b']
  it('páginas do site: só caminhos que começam com uma barra', () => {
    for (const ruim of RUINS_PAGINA) expect(caminhoInternoSeguro(ruim), String(ruim)).toBeNull()
    for (const bom of ['/', '/espaco', '/modelos?tipo=amadoras', '/a/b#c', ' /espaco ']) expect(caminhoInternoSeguro(bom), bom).not.toBeNull()
  })

  it('outros sites: só http(s)', () => {
    expect(urlExternaSegura('https://www.redtube.com.br/')).toBe('https://www.redtube.com.br/')
    expect(urlExternaSegura('http://exemplo.com')).toBe('http://exemplo.com/')
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://x.com', 'redtube.com.br', '//x.com', '', '   ', null, 5]) {
      expect(urlExternaSegura(bad), String(bad)).toBeNull()
    }
  })

  it('a validação do painel recusa e explica; submenu não precisa de link', () => {
    expect(validarLink('pagina', '/espaco')).toBe(true)
    expect(validarLink('externo', 'https://exemplo.com')).toBe(true)
    expect(validarLink('submenu', undefined)).toBe(true)
    for (const [acao, link] of [['pagina', 'javascript:alert(1)'], ['pagina', '//evil.com'], ['pagina', ''], ['externo', '/espaco'], ['externo', 'javascript:x'], ['externo', undefined]] as const) {
      expect(typeof validarLink(acao, link), `${acao} ${link}`).toBe('string')
    }
  })

  it('o que já está gravado também é filtrado na leitura (item some, o resto fica)', () => {
    const cfg = toMenuConfig({
      menuVisitantes: [
        linha('Ok'),
        { rotulo: 'Mau', acao: 'pagina', link: 'javascript:alert(1)' },
        { rotulo: 'Mau2', acao: 'pagina', link: '//evil.com' },
        { rotulo: 'Mau3', acao: 'externo', link: 'javascript:alert(1)' },
        { rotulo: 'Pai', acao: 'pagina', link: '/pai', submenu: [{ rotulo: 'Filho mau', acao: 'pagina', link: '//evil.com' }, { rotulo: 'Filho', acao: 'pagina', link: '/filho' }] },
      ],
    } as never)
    expect(plano(cfg.visitantes).map((i) => i.label)).toEqual(['Ok', 'Pai'])
    expect(cfg.visitantes[1].children?.map((c) => c.href)).toEqual(['/filho'])
    expect(JSON.stringify(cfg)).not.toMatch(/javascript:|evil/)
  })
})

describe('Migração: o seed reproduz o menu de hoje', () => {
  const SEM_EDICAO = { rotulos: {}, ocultos: [], linkExterno: null }
  const planoDoSeed = (itens: ReturnType<typeof montarMenus>['visitantes']) => plano(toMenuConfig({ menuVisitantes: itens as never }).visitantes)

  it('sem edição nenhuma (global nunca salvo): idêntico ao padrão e às árvores de antes', () => {
    const seed = montarMenus(SEM_EDICAO)
    expect(planoDoSeed(seed.visitantes)).toEqual(ESPERADO_VISITANTES)
    expect(plano(toMenuConfig({ menuAssinantes: seed.assinantes as never }).assinantes)).toEqual(ESPERADO_ASSINANTES)
    expect(seed.esconderPromocao).toBe(false)
    // frozen copy == the module's defaults (the migration must not drift from what the site falls back to)
    expect(seed.visitantes).toEqual(MENU_PADRAO_VISITANTES.map(comOculto))
    expect(seed.assinantes).toEqual(MENU_PADRAO_ASSINANTES.map(comOculto))
  })

  it('usa os textos que a equipe editou em Textos do site (nos dois menus); vazio = original', () => {
    const seed = montarMenus({ ...SEM_EDICAO, rotulos: { festas: 'Agenda', normas: 'Código', classisex: ' Classi ', galeria: '' } })
    expect(textoPuro(toMenuConfig({ menuVisitantes: seed.visitantes as never }).visitantes[0].label)).toBe('Agenda')
    expect(acharItem(toMenuConfig({ menuVisitantes: seed.visitantes as never }).visitantes, 'normas')).toBeDefined()
    expect(seed.visitantes[1].submenu![0].rotulo).toBe('Código')
    expect(seed.assinantes[1].submenu![0].rotulo).toBe('Código')
    expect(seed.visitantes[4].rotulo).toBe('Classi')
    expect(seed.assinantes[4].rotulo).toBe('Classi')
    expect(seed.visitantes[3].rotulo).toBe('Galeria')
  })

  it('itens escondidos viram oculto nos dois menus; promocao vira a caixa da página inicial', () => {
    const seed = montarMenus({ ...SEM_EDICAO, ocultos: ['espaco', 'galeria-amadoras', 'promocao', 'videos', 'inexistente'] })
    const cfg = toMenuConfig({ menuVisitantes: seed.visitantes as never, menuAssinantes: seed.assinantes as never, esconderPromocao: seed.esconderPromocao })
    for (const lista of [cfg.visitantes, cfg.assinantes]) {
      expect(keys(lista)).not.toContain('espaco')
      expect(keys(lista)).not.toContain('galeria-amadoras')
      expect(keys(lista)).toContain('galeria-profissionais')
      expect(keys(lista)).not.toContain('videos')
    }
    expect(cfg.ocultos).toEqual(expect.arrayContaining(['espaco', 'galeria-amadoras', 'videos', 'galeria-videos-amadores', 'promocao']))
    expect(seed.esconderPromocao).toBe(true)
  })

  it('link externo: texto e endereço editados; desativado, chave escondida ou endereço inválido = escondido', () => {
    const acharExterno = (s: ReturnType<typeof montarMenus>) => s.assinantes.find((i) => i.chave === 'videos')!.submenu!.find((i) => i.chave === 'link-externo')!
    expect(acharExterno(montarMenus({ ...SEM_EDICAO, linkExterno: { ativo: true, rotulo: ' Outro ', url: 'https://exemplo.com.br/x' } }))).toMatchObject({
      rotulo: 'Outro',
      link: 'https://exemplo.com.br/x',
      oculto: false,
    })
    expect(acharExterno(montarMenus({ ...SEM_EDICAO, linkExterno: { ativo: false } })).oculto).toBe(true)
    expect(acharExterno(montarMenus({ ...SEM_EDICAO, ocultos: ['link-externo'] })).oculto).toBe(true)
    expect(acharExterno(montarMenus({ ...SEM_EDICAO, linkExterno: { ativo: true, url: 'javascript:alert(1)' } }))).toMatchObject({ link: 'https://www.redtube.com.br/', oculto: true })
    expect(acharExterno(montarMenus({ ...SEM_EDICAO, linkExterno: { ativo: null, rotulo: null, url: null } }))).toMatchObject({ rotulo: 'Pornô grátis', oculto: false })
    // never in the visitors' menu
    expect(JSON.stringify(montarMenus(SEM_EDICAO).visitantes)).not.toContain('redtube')
  })

  it('as linhas das duas tabelas: ordem sequencial, pai certo, ids de 24 hex únicos', () => {
    const { visitantes } = montarMenus(SEM_EDICAO)
    const linhas = achatar(visitantes)
    expect(linhas.itens.map((l) => l.ordem)).toEqual(visitantes.map((_, i) => i + 1))
    const quem = linhas.itens.find((l) => l.chave === 'quem-somos')!
    expect(linhas.subitens.filter((l) => l.pai === quem.id).map((l) => [l.ordem, l.chave])).toEqual([[1, 'normas'], [2, 'regras'], [3, 'dicas']])
    const ids = [...linhas.itens, ...linhas.subitens].map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{24}$/)
    expect(linhas.itens.find((l) => l.chave === 'videos')).toMatchObject({ acao: 'submenu', link: null })
  })

  it('lê o texto de um editor gravado (uma linha); vazio ou inválido = nada', () => {
    expect(rotuloDoEditor(textoParaRico('Quem  somos'))).toBe('Quem  somos')
    expect(rotuloDoEditor(textoParaRico('Duas\nlinhas'))).toBe('Duas linhas')
    expect(rotuloDoEditor(textoParaRico('   '))).toBe('')
    expect(rotuloDoEditor(null)).toBe('')
    expect(rotuloDoEditor('texto')).toBe('')
  })
})

function comOculto<T extends { oculto?: boolean; submenu?: T[] }>(item: T): T {
  return { ...item, oculto: false, ...(item.submenu ? { submenu: item.submenu.map(comOculto) } : {}) }
}
