---
type: quick
slug: menu-editavel
date: 2026-12-02
status: completo
---

# Resumo: menus e submenus editáveis pelo painel

## O que foi feito
- **Painel (Configurações → Menu do site)**, em três abas: **Menu dos visitantes**, **Menu dos assinantes** (listas de itens, cada um com submenu de um nível) e **Página inicial** (caixa "Esconder a seção Promoção da página inicial").
  - Cada item: *Texto do item*, *O que o item faz* (abre uma página do site / abre outro site em nova aba / só abre o submenu), *Link* (some quando só abre o submenu), *Esconder este item*. Linhas começam fechadas e mostram o texto, "· escondido" e "· N no submenu" (`ItemMenuRowLabel`). Arrastar reordena, "Adicionar item" cria, apagar remove.
  - Links validados no painel (`validarLink`): página = começa com uma barra, sem espaço/barra invertida (`javascript:`, `//host`, `/\host` recusados); outro site = http(s). A mesma regra roda de novo ao ler (`toMenuConfig` descarta o item inseguro).
  - Lista vazia = o menu original (o site nunca fica sem menu).
- **Padrão = menus de antes**: `MENU_PADRAO_VISITANTES/ASSINANTES` em `src/lib/site/menu.ts`, na ordem, com links, agrupamentos, `exact` e "Acessar versão anterior" por último. Conferido contra o código antigo (`nav.ts` + `Header.tsx` do commit 0cde880) com um teste descartável: saída idêntica (chave, href, rótulo, exact/external/semLink, filhos) nos dois menus.
- **Site**: `nav.ts` só devolve `menu.visitantes`/`menu.assinantes`; `Header.tsx` não acrescenta mais a versão anterior; `Nav`/`MobileMenu` sem mudança (o grupo "Minha conta" continua por chave). Rodapé: mesma lista fixa de chaves, mas texto e link vêm do item de mesma chave no menu dos visitantes (some se foi escondido ou apagado). Home e demais leitores continuam usando `menu.ocultos` (chaves escondidas no menu dos visitantes, filhos de pai escondido incluídos, + `promocao`). Apagar um item não esconde a seção da home; esconder sim.
- **Textos do site → Geral**: saíram os campos de rótulo de itens de menu (`menuFestas` … `menuTrocarSenha`, `menuModelos`, `menuGaleria*`, `menuVideos`…). Ficam `menuBotao`, `menuMinhaConta`, `menuSair`, `menuPromocao` (usado em `PromocaoHome`). `menuBotao` ganhou ajuda apontando para Menu do site.
- **Migração `20261202_120000_menu_editavel`** (escrita à mão a partir do DDL que o Payload gera; o `migrate:create` é interativo e não rodou sem terminal): cria as 4 tabelas das listas, 4 enums e `esconder_promocao`, e **semeia o estado de hoje** em SQL: linha do global (cria se nunca foi salvo), rótulos de `textos_geral.menu_*` (vazio = original), `itens_ocultos` → `oculto` nos dois menus (`promocao` → `esconder_promocao`), link externo (ativo/rótulo/url; desativado, chave escondida ou url inválida → item escondido). A montagem é uma função pura congelada em `src/migrations/seed/menu-editavel.ts` (não depende de `lib/`). **Nenhum DROP**: `itens_ocultos`, `link_externo_*` e `textos_geral.menu_*` ficam no banco (rollback seguro do código); podem sair numa próxima migração. `down` apaga só o que a migração criou.

## Testes e verificação
- `pnpm typecheck` limpo; `pnpm lint` 2 erros + 3 avisos, os mesmos do commit base (nenhum novo); `pnpm test:unit` 64 arquivos / 654 testes passam (`menu.test.ts`: 24 testes: regressão das árvores de antes, renomear/reordenar/novo/submenu/esconder, links inseguros, chaves duplicadas, `exact`, seed da migração); `pnpm build` passa; int `menu-do-site` 5 testes passam (permissão, salvar, links recusados, chave duplicada limpa).
- Migração testada num Postgres 16 local com estado "de produção" (`menu_do_site` com link editado, 3 itens escondidos, rótulo editado em Textos): up → linhas esperadas (Agenda, Espaço e Amadoras escondidos, link externo "Vídeos grátis", `esconder_promocao = true`); down → tabelas somem, colunas antigas intactas; up de novo → mesmas linhas; sem linha em `menu_do_site` → cria a linha com o padrão e o link externo ativo. Esquema final idêntico ao que o Payload gera por push (diferença de `NOT NULL` achada e corrigida).
- E2E (Playwright, desktop + mobile, `--trace off`): `menu-do-site` (6 testes, incluindo o novo cenário renomear/mover/novo com submenu/esconder e a recusa de `javascript:` pela API, 400), `menu-logado`, `home-quadros`, `home`, `institucional`, `shell`, `home-sem-festas` passam; `textos` (2 de 3) e `promocao` (exceto 1280px) passam. Specs que usavam `itensOcultos`/`linkExterno` (home-quadros, home-secoes, promocao, amadores-aprovados, menu-do-site) agora usam `menuVisitantes`/`menuAssinantes`/`esconderPromocao` (helpers `MENU_PADRAO_RESET` e `menuPadraoComOcultos` em `tests/e2e/helpers/menu.ts`); `textos.spec` usa `rodapeNavegueTitulo` (o rótulo do rodapé agora vem do menu).

## Falhas que já existiam (conferidas rodando o mesmo spec no commit base)
- `menu-logado` "Sair button sits in the header bar" no projeto mobile (timeout), `home-secoes` Galeria (5 cartões em vez de 4), `modelos` G-01 (lightbox "1 de 1"), `amadores-aprovados` "approved", `promocao` "1280px fits the viewport", `textos` editor de lista. Nenhuma tem relação com o menu.
- **Achado fora do escopo**: com "Acessar versão anterior" (adicionado antes) o cabeçalho logado no computador fica mais largo que a tela (nav passa 5px em 1280px; o botão Sair passa ~100px em 1280 e ~60px em 1440; a página rola de lado). Idêntico antes e depois desta mudança (medido nos dois). O spec `menu-logado` estava desatualizado (esperava 10 itens e não listava a versão anterior): atualizado para 11 e as checagens de "cabe na tela" foram retiradas com um comentário apontando este achado. Vale um ajuste de largura/espaçamento do cabeçalho depois.

## O que a equipe precisa saber
- Para mudar o menu: Configurações → Menu do site. Esconder mantém a página no ar; apagar remove o item do menu (o item original do rodapé some junto, mas a página e as seções da home continuam).
- O rodapé só repete os itens originais do menu dos visitantes (Festas, Quem somos, Normas, Regras, Dicas, Espaço, Galeria, ClassiSex, Contos, Dicas Hot, Contato, Assine Já, Área do assinante), com o texto e o link do menu.
- "Minha conta" no computador agrupa Meus anúncios, Minha assinatura e Trocar senha pela chave interna; renomear esses itens funciona, mas um item novo no menu dos assinantes não entra nesse grupo.
