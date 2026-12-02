---
type: quick
slug: menu-editavel
date: 2026-12-02
planner: opus
executor: sonnet
---

# Plano: menus e submenus editáveis pelo painel

Pedido (Furlan, 2026-12-02): "os menus e submenus da aplicação deve ser possível alterar pelo menu administrativo".
Escopo: criar, renomear, reordenar, esconder, definir links e submenus do menu do topo (computador e celular), tanto o
menu de visitantes quanto o menu de assinantes logados. **Depois do deploy o site não pode mudar visualmente**: os menus
atuais (com os textos e itens escondidos que a equipe já configurou) viram os dados iniciais.

Base: `main` 0cde880. Branch `claude/project-thread-j4t98t`.

## Estado atual (lido no código)
- Itens fixos em código: `src/lib/site/nav.ts` (`getNavItems` visitantes, `getMemberNavItems` assinantes, `VERSAO_ANTERIOR_ITEM`
  acrescentado no `Header.tsx` ao final dos dois).
- Rótulos vêm de Textos do site → Geral (`src/lib/textos/areas/geral.ts`, campos `menuFestas`, `menuQuemSomos`, ... rich text Lexical "linha").
- Global `menu-do-site` (`src/globals/MenuDoSite.ts`): `itensOcultos` (select hasMany com chaves de `MENU_ITENS` em
  `src/lib/site/menu.ts`) e grupo `linkExterno` (ativo/rótulo/url, item "Pornô grátis" do submenu Vídeos, só assinantes).
- `menu.ocultos` também é lido por `Footer.tsx`, pela home (`page.tsx`: GaleriaTeaser, ClassiContosDicas, PromocaoHome com a chave `promocao`)
  e possivelmente `(membros)/layout.tsx`.
- `Nav.tsx` agrupa no computador as chaves `meus-anuncios`, `minha-assinatura`, `trocar-senha` em "Minha conta" (+ Sair);
  `MobileMenu.tsx` lista tudo + Sair.

## M1. Modelo de dados (global `menu-do-site`)
Trocar os campos por abas (`type: 'tabs'`):
1. **Menu dos visitantes** → array `menuVisitantes`
2. **Menu dos assinantes** → array `menuAssinantes` (descrição: aparece para quem está logado como assinante; "Minha conta" no computador agrupa Meus anúncios, Minha assinatura e Trocar senha)
3. **Página inicial** → checkbox `esconderPromocao` ("Esconder a seção Promoção da página inicial") — substitui a chave `promocao` de `itensOcultos`.

Linha do array (item do menu):
- `rotulo` text, obrigatório ("Texto do item").
- `acao` radio, obrigatório, padrão `pagina`: `pagina` "Abre uma página do site" · `externo` "Abre outro site em nova aba" · `submenu` "Só abre o submenu (sem link próprio)".
- `link` text: obrigatório quando `acao !== 'submenu'` (escondido via `admin.condition` quando `submenu`). Validação: `pagina` → começa com `/` e não com `//`, sem espaços; `externo` → `urlExternaSegura` (http/https). Descrição com exemplos (`/espaco`, `/modelos?tipo=amadoras`, `https://...`).
- `oculto` checkbox "Esconder (o item some do site, a página continua existindo)".
- `submenu` array (um nível só), linhas: `rotulo`, `acao` (`pagina` | `externo`), `link`, `oculto`, `chave` — mesmas validações.
- `chave` text, `admin.hidden: true`: nome estável dos itens originais (`festas`, `quem-somos`, `normas`, ..., `link-externo`, `versao-anterior`). Itens novos ficam sem chave.
- `admin.components.RowLabel` (componente cliente, ex. `src/components/admin/menu/ItemMenuRowLabel.tsx`) mostrando o rótulo, "· escondido" quando oculto e "· N no submenu"; `initCollapsed: true` para a lista ficar curta e fácil de arrastar. Regenerar importmap.
- Descrição do global em português simples: arraste para reordenar, "Adicionar item", esconder vs. apagar; "O rodapé mostra só os itens originais do menu de visitantes (com o texto e o link daqui)".
- Remover `itensOcultos` e `linkExterno` da config **sem DROP** no banco (rollback seguro: o código anterior continua achando as colunas). Anotar no SUMMARY que podem ser removidas numa próxima migração.
- Manter `access` (read público, update `isStaff`) e o hook `afterChange` → `expire(['menu'])`.

## M2. Módulo puro `src/lib/site/menu.ts` (sem Payload/Next, testável)
- `MENU_PADRAO_VISITANTES` e `MENU_PADRAO_ASSINANTES`: árvores com rótulo texto puro (= `padrao` atual dos campos de Textos), acao, link, chave — **exatamente** a ordem/links/agrupamentos de hoje, incluindo `versao-anterior` (externo, `https://anterior.swingbrasilia.com.br/`, "Acessar versão anterior") por último nos dois, e no menu de assinantes o grupo Vídeos com `link-externo` ("Pornô grátis", `LINK_EXTERNO_PADRAO.url`) antes de Amadores. Hrefs de Quem somos/Normas/Regras/Dicas via `pathForKey` (resolver para string na definição).
- `toMenuConfig(doc)` → `{ visitantes: NavItem[]; assinantes: NavItem[]; ocultos: string[] }`:
  - array vazio/ausente → usa o padrão correspondente (nunca deixa o site sem menu).
  - descarta linhas escondidas, linhas sem rótulo, links inválidos (nunca `javascript:` etc.); `submenu` sem filhos visíveis some; item `pagina` com submenu = rótulo com link + seta (comportamento atual).
  - `key` = `chave` || `item-${id}` (fallback índice); `external` para `externo`; `semLink` para `submenu`; `exact` = true quando outro item do mesmo menu tem href começando com `${href}/` (cobre `/area-do-assinante` vs `/area-do-assinante/...`; `/` continua com a regra especial de `isActivePath`).
  - `label` = `textoParaRico(rotulo)` para os componentes continuarem iguais.
  - `ocultos` = chaves escondidas no menu de visitantes (filho de pai escondido conta como escondido) + `'promocao'` se `esconderPromocao`. Apagar um item NÃO esconde seções da home, só esconder.
- `MENU_VAZIO` vira o config padrão (fallback sem banco). `estaOculto(key, ocultos)` = `ocultos.includes(key)` (a herança já foi resolvida). Remover `MENU_ITENS`/`PARENT` se ficarem sem uso.
- Tipos serializáveis (o config passa pelo cache do Next como JSON).

## M3. Site
- `nav.ts`: `getNavItems(menu)` / `getMemberNavItems(menu)` devolvem `menu.visitantes` / `menu.assinantes`; remover árvores fixas, `videosGrupo`, `VERSAO_ANTERIOR_ITEM` (agora é dado). Atualizar o comentário do topo.
- `Header.tsx`: não acrescenta mais `VERSAO_ANTERIOR_ITEM`; não precisa mais de `getTextos('geral')` para os itens (continua para `menuSair`).
- `Nav.tsx` / `MobileMenu.tsx`: sem mudança visual. Manter `ACCOUNT_KEYS` por chave. Conferir que itens novos (sem chave) renderizam igual aos demais e que `key` é estável.
- `Footer.tsx`: lista fixa de chaves na ordem atual; rótulo e link vêm do item de mesma chave no menu de visitantes (procurar no topo e nos submenus); some se a chave não existe mais ou está escondida. Links legais sem mudança.
- `page.tsx` (home) e demais leitores de `menu.ocultos`: continuam funcionando com o novo `ocultos`.
- `Textos do site → Geral`: remover os campos de rótulo de itens (`menuFestas` … `menuTrocarSenha`, `menuModelos`, `menuGaleria*`, `menuVideos`, `menuGaleriaVideosAmadores`, `menuAreaAssinante`, `menuMeusAnuncios`, `menuMinhaAssinatura`, `menuAssineJa`, ...). Manter `menuBotao`, `menuMinhaConta`, `menuSair` e qualquer campo ainda usado fora do menu (ex.: `menuPromocao` em `PromocaoHome`; conferir com grep). Sem DROP das colunas de `textos_geral` (rollback). Ajustar a ajuda de `menuMinhaConta` se citar algo que mudou.

## M4. Migração `src/migrations/20261202_120000_menu_editavel.ts` (+ registrar em `index.ts`)
- DDL exato gerado pelo Payload: subir um Postgres local (binários em `/usr/lib/postgresql/16/bin` ou docker), `pnpm payload migrate` até a última migração, depois `pnpm payload migrate:create menu_editavel` com a config nova. Copiar só o DDL de criação das tabelas/enums das arrays e da coluna `esconder_promocao`; **remover** do gerado qualquer DROP de `itens_ocultos`/`link_externo_*`/colunas de textos. Apagar o .json gerado se as migrações recentes não usam (seguir o padrão das últimas).
- Seed em SQL no `up` (não usar `payload.updateGlobal`, para a migração não depender da config futura):
  - garantir a linha de `menu_do_site` (inserir se o global nunca foi salvo);
  - ler `textos_geral` (colunas jsonb `menu_*`) → texto puro com `ricoParaTexto`/`textoPuro`; vazio/ausente → padrão;
  - ler `menu_do_site_itens_ocultos` → `oculto=true` nas chaves correspondentes (nos DOIS menus, como hoje; `promocao` → `esconder_promocao=true`);
  - ler `link_externo_ativo/rotulo/url` → item `link-externo` (ativo=false → oculto; url inválida → padrão escondido);
  - inserir as linhas de `MENU_PADRAO_*` com esses ajustes, ids `crypto.randomBytes(12).toString('hex')`, `_order` sequencial, `_parent_id`.
  - Idempotente: se já existem linhas nas tabelas novas, não semear de novo.
- `down`: drop das tabelas/enums novos e da coluna `esconder_promocao`.
- Regenerar `src/payload-types.ts` (`pnpm generate:types`) e importmap (`pnpm generate:importmap`).

## M5. Testes
- `tests/unit/menu.test.ts` reescrito:
  - **Regressão visual**: `toMenuConfig(null)` (e o seed com Textos padrão) produz exatamente as listas de hoje — chaves, hrefs, rótulos, ordem, `semLink`, `external`, `exact` — para visitantes e assinantes, incluindo `versao-anterior` por último (copiar as árvores esperadas do `nav.ts` atual antes de apagar).
  - renomear, reordenar, item novo com/sem submenu, esconder pai leva os filhos, grupo sem filhos visíveis some, link `javascript:`/`//evil` descartado, `ocultos` + `esconderPromocao`.
  - função de seed da migração (extrair a montagem das linhas para uma função pura exportada e testar: Textos editados, itens escondidos, link externo desativado).
- E2E: atualizar `tests/e2e/menu-do-site.spec.ts` e `menu-logado.spec.ts` (RESET agora é `menuVisitantes`/`menuAssinantes` vazios = padrão, ou o padrão explícito) e acrescentar cenário: equipe renomeia um item, move outro, adiciona item com submenu e esconde um → topo (computador e celular) e rodapé refletem; `javascript:` recusado pela API (400). Helper em `tests/e2e/helpers/api.ts` se preciso.
- Gate: `pnpm typecheck`, `pnpm lint` (sem erros novos), `pnpm test:unit`, `pnpm build`, Playwright dos specs tocados (menu-do-site, menu-logado, home, institucional) contra o Postgres local se possível; se o ambiente impedir, registrar no SUMMARY o que não rodou.

## M6. Interface (regra do projeto)
Usar a skill Impeccable (`.claude/skills/impeccable/`) para a parte de painel (RowLabel, descrições, rótulos dos campos): texto curto e claro para equipe não técnica, sem jargão ("link", "submenu" ok). O site público não muda.

## M7. Fechamento
`SUMMARY.md` nesta pasta, linha na tabela de quick tasks de `.planning/STATE.md`, commits em português com o rodapé de atribuição, push para `claude/project-thread-j4t98t`.
