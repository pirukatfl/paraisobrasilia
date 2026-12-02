import type { Field, GlobalAfterChangeHook, GlobalBeforeChangeHook, GlobalConfig } from 'payload'

import { isStaff } from '../access/roles'
import { expire } from '../lib/cache/expire'
import { validarLink } from '../lib/site/menu'

const revalidateMenu: GlobalAfterChangeHook = ({ doc }) => {
  expire(['menu'])
  return doc
}

type Linha = { chave?: string | null; submenu?: Linha[] | null }

/** "Duplicar linha" copies the hidden `chave` too: only the first row keeps the original item's name. */
function limparChavesRepetidas(linhas: unknown): void {
  if (!Array.isArray(linhas)) return
  const vistas = new Set<string>()
  const visitar = (linha: Linha) => {
    if (typeof linha.chave === 'string' && linha.chave) {
      if (vistas.has(linha.chave)) linha.chave = null
      else vistas.add(linha.chave)
    }
    linha.submenu?.forEach(visitar)
  }
  ;(linhas as Linha[]).forEach(visitar)
}

const limparChaves: GlobalBeforeChangeHook = ({ data }) => {
  limparChavesRepetidas(data.menuVisitantes)
  limparChavesRepetidas(data.menuAssinantes)
  return data
}

const validarLinhaLink = (value: unknown, { siblingData }: { siblingData: unknown }) =>
  validarLink((siblingData as { acao?: unknown } | undefined)?.acao, value)

const camposComuns = (opcoesAcao: { label: string; value: string }[]): Field[] => [
  { name: 'rotulo', type: 'text', label: 'Texto do item', required: true },
  {
    name: 'acao',
    type: 'radio',
    label: 'O que o item faz',
    defaultValue: 'pagina',
    required: true,
    options: opcoesAcao,
  },
  {
    name: 'link',
    type: 'text',
    label: 'Link',
    admin: {
      description:
        'Página do site: comece com uma barra, por exemplo /espaco ou /modelos?tipo=amadoras. Outro site: o endereço completo, por exemplo https://exemplo.com.br.',
      condition: (_data, siblingData) => siblingData?.acao !== 'submenu',
    },
    validate: validarLinhaLink,
  },
  {
    name: 'oculto',
    type: 'checkbox',
    label: 'Esconder este item',
    defaultValue: false,
    admin: { description: 'O item some do site, mas a página continua existindo. Desmarque para mostrar de novo.' },
  },
  // Stable name of the original items (the footer and the home look them up); never shown in the panel
  { name: 'chave', type: 'text', admin: { hidden: true } },
]

const itemMenu = (nome: 'menuVisitantes' | 'menuAssinantes', descricao: string): Field => ({
  name: nome,
  type: 'array',
  label: 'Itens do menu',
  labels: { singular: 'item', plural: 'itens' },
  admin: {
    description: descricao,
    initCollapsed: true,
    components: { RowLabel: '/components/admin/menu/ItemMenuRowLabel#ItemMenuRowLabel' },
  },
  fields: [
    ...camposComuns([
      { label: 'Abre uma página do site', value: 'pagina' },
      { label: 'Abre outro site em nova aba', value: 'externo' },
      { label: 'Só abre o submenu (sem link próprio)', value: 'submenu' },
    ]),
    {
      name: 'submenu',
      type: 'array',
      label: 'Submenu',
      labels: { singular: 'subitem', plural: 'subitens' },
      admin: {
        description: 'Itens que aparecem quando o visitante abre este item. Só um nível.',
        initCollapsed: true,
        components: { RowLabel: '/components/admin/menu/ItemMenuRowLabel#ItemMenuRowLabel' },
        condition: (_data, siblingData) => siblingData?.acao !== 'externo',
      },
      fields: camposComuns([
        { label: 'Abre uma página do site', value: 'pagina' },
        { label: 'Abre outro site em nova aba', value: 'externo' },
      ]),
    },
  ],
})

/**
 * Menu do site: the items of the header menu (desktop and phone) for visitors and for logged-in subscribers,
 * editable by staff (create, rename, reorder, hide, set links and submenus). Empty list = the original menu
 * (see MENU_PADRAO_* in lib/site/menu.ts); the migration that introduced it seeds the current state.
 * The old fields (`itensOcultos`, `linkExterno`) left the config but their columns stay in the database for a
 * safe rollback; a later migration can drop them.
 */
export const MenuDoSite: GlobalConfig = {
  slug: 'menu-do-site',
  label: 'Menu do site',
  admin: {
    group: 'Configurações',
    description:
      'Os itens do menu do topo, no computador e no celular. Arraste pelo ícone à esquerda para mudar a ordem e use "Adicionar item" para criar um novo. Para tirar um item do ar sem perdê-lo, marque "Esconder este item"; apagar remove de vez. O rodapé repete só os itens originais do menu dos visitantes, com o texto e o link daqui.',
  },
  access: {
    read: () => true,
    // Where visitors and subscribers are sent is a staff decision
    update: isStaff,
  },
  hooks: {
    beforeChange: [limparChaves],
    afterChange: [revalidateMenu],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Menu dos visitantes',
          description: 'O que aparece para quem ainda não entrou no site como assinante.',
          fields: [
            itemMenu(
              'menuVisitantes',
              'Se a lista ficar vazia, o menu original volta sozinho. Itens que abrem outro site abrem em nova aba.',
            ),
          ],
        },
        {
          label: 'Menu dos assinantes',
          description: 'O que aparece para quem entrou como assinante.',
          fields: [
            itemMenu(
              'menuAssinantes',
              'No computador, "Minha conta" reúne Meus anúncios, Minha assinatura e Trocar senha, e o botão Sair fica sempre no fim. Se a lista ficar vazia, o menu original volta sozinho.',
            ),
          ],
        },
        {
          label: 'Página inicial',
          fields: [
            {
              name: 'esconderPromocao',
              type: 'checkbox',
              label: 'Esconder a seção Promoção da página inicial',
              defaultValue: false,
              admin: { description: 'A seção só aparece quando há uma promoção no ar; marque para nunca mostrá-la.' },
            },
          ],
        },
      ],
    },
  ],
}
