import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { achatar, COLUNA_DO_ROTULO, montarMenus, rotuloDoEditor, type LinhaSql } from './seed/menu-editavel'

/**
 * Menu do site editável (pedido do cliente, 2026-12-02): os itens do menu do topo (visitantes e assinantes, com
 * submenus) viram listas do painel e "Esconder a seção Promoção" vira uma caixa na aba Página inicial.
 * O que o site mostrava antes é o ponto de partida: os textos de Textos do site → Geral, os itens escondidos e o link
 * externo viram as linhas das listas, para o site ficar igual depois do deploy. Escrita à mão a partir do esquema que o
 * Payload gera. NADA é apagado: as colunas e tabelas antigas (itens_ocultos, link_externo_*, textos_geral.menu_*) ficam
 * para o código anterior continuar funcionando se for preciso voltar; uma próxima migração pode removê-las.
 * Down: apaga as listas novas e a coluna esconder_promocao.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_menu_do_site_menu_visitantes_acao" AS ENUM('pagina', 'externo', 'submenu');
  CREATE TYPE "public"."enum_menu_do_site_menu_visitantes_submenu_acao" AS ENUM('pagina', 'externo');
  CREATE TYPE "public"."enum_menu_do_site_menu_assinantes_acao" AS ENUM('pagina', 'externo', 'submenu');
  CREATE TYPE "public"."enum_menu_do_site_menu_assinantes_submenu_acao" AS ENUM('pagina', 'externo');
  CREATE TABLE "menu_do_site_menu_visitantes_submenu" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rotulo" varchar NOT NULL,
  	"acao" "enum_menu_do_site_menu_visitantes_submenu_acao" DEFAULT 'pagina',
  	"link" varchar,
  	"oculto" boolean DEFAULT false,
  	"chave" varchar
  );
  
  CREATE TABLE "menu_do_site_menu_visitantes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rotulo" varchar NOT NULL,
  	"acao" "enum_menu_do_site_menu_visitantes_acao" DEFAULT 'pagina' NOT NULL,
  	"link" varchar,
  	"oculto" boolean DEFAULT false,
  	"chave" varchar
  );
  
  CREATE TABLE "menu_do_site_menu_assinantes_submenu" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rotulo" varchar NOT NULL,
  	"acao" "enum_menu_do_site_menu_assinantes_submenu_acao" DEFAULT 'pagina',
  	"link" varchar,
  	"oculto" boolean DEFAULT false,
  	"chave" varchar
  );
  
  CREATE TABLE "menu_do_site_menu_assinantes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rotulo" varchar NOT NULL,
  	"acao" "enum_menu_do_site_menu_assinantes_acao" DEFAULT 'pagina' NOT NULL,
  	"link" varchar,
  	"oculto" boolean DEFAULT false,
  	"chave" varchar
  );
  
  ALTER TABLE "menu_do_site" ADD COLUMN "esconder_promocao" boolean DEFAULT false;
  ALTER TABLE "menu_do_site_menu_visitantes_submenu" ADD CONSTRAINT "menu_do_site_menu_visitantes_submenu_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menu_do_site_menu_visitantes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menu_do_site_menu_visitantes" ADD CONSTRAINT "menu_do_site_menu_visitantes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menu_do_site"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menu_do_site_menu_assinantes_submenu" ADD CONSTRAINT "menu_do_site_menu_assinantes_submenu_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menu_do_site_menu_assinantes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menu_do_site_menu_assinantes" ADD CONSTRAINT "menu_do_site_menu_assinantes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menu_do_site"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "menu_do_site_menu_visitantes_submenu_order_idx" ON "menu_do_site_menu_visitantes_submenu" USING btree ("_order");
  CREATE INDEX "menu_do_site_menu_visitantes_submenu_parent_id_idx" ON "menu_do_site_menu_visitantes_submenu" USING btree ("_parent_id");
  CREATE INDEX "menu_do_site_menu_visitantes_order_idx" ON "menu_do_site_menu_visitantes" USING btree ("_order");
  CREATE INDEX "menu_do_site_menu_visitantes_parent_id_idx" ON "menu_do_site_menu_visitantes" USING btree ("_parent_id");
  CREATE INDEX "menu_do_site_menu_assinantes_submenu_order_idx" ON "menu_do_site_menu_assinantes_submenu" USING btree ("_order");
  CREATE INDEX "menu_do_site_menu_assinantes_submenu_parent_id_idx" ON "menu_do_site_menu_assinantes_submenu" USING btree ("_parent_id");
  CREATE INDEX "menu_do_site_menu_assinantes_order_idx" ON "menu_do_site_menu_assinantes" USING btree ("_order");
  CREATE INDEX "menu_do_site_menu_assinantes_parent_id_idx" ON "menu_do_site_menu_assinantes" USING btree ("_parent_id");`)

  // Já semeado (nunca acontece numa primeira execução): não semear de novo por cima do que a equipe editou.
  const existentes = await db.execute(sql`
    SELECT (SELECT count(*) FROM "menu_do_site_menu_visitantes") + (SELECT count(*) FROM "menu_do_site_menu_assinantes") AS "n"`)
  if (Number((existentes.rows[0] as { n: string | number }).n) > 0) return

  // 1. A linha do global (nunca salvo = ainda não existe)
  const globalRow = await db.execute(sql`SELECT "id", "link_externo_ativo" AS "ativo", "link_externo_rotulo" AS "rotulo", "link_externo_url" AS "url" FROM "menu_do_site" ORDER BY "id" LIMIT 1`)
  let globalId: number
  let linkExterno: { ativo: boolean | null; rotulo: string | null; url: string | null } | null = null
  if (globalRow.rows.length > 0) {
    const r = globalRow.rows[0] as { id: number; ativo: boolean | null; rotulo: string | null; url: string | null }
    globalId = r.id
    linkExterno = { ativo: r.ativo, rotulo: r.rotulo, url: r.url }
  } else {
    const nova = await db.execute(sql`INSERT INTO "menu_do_site" ("updated_at", "created_at") VALUES (now(), now()) RETURNING "id"`)
    globalId = (nova.rows[0] as { id: number }).id
  }

  // 2. Itens escondidos
  const ocultosRows = await db.execute(sql`SELECT "value" FROM "menu_do_site_itens_ocultos" WHERE "parent_id" = ${globalId}`)
  const ocultos = (ocultosRows.rows as { value: string | null }[]).flatMap((r) => (r.value ? [r.value] : []))

  // 3. Rótulos editados em Textos do site → Geral (colunas jsonb; vazio = o texto original)
  const rotulos: Record<string, string> = {}
  const textos = await db.execute(sql`SELECT * FROM "textos_geral" ORDER BY "id" LIMIT 1`)
  if (textos.rows.length > 0) {
    const linha = textos.rows[0] as Record<string, unknown>
    for (const [chave, coluna] of Object.entries(COLUNA_DO_ROTULO)) {
      const texto = rotuloDoEditor(linha[coluna])
      if (texto) rotulos[chave] = texto
    }
  }

  // 4. As linhas
  const menus = montarMenus({ rotulos, ocultos, linkExterno })
  const grava = async (
    linhas: LinhaSql[],
    tabela: 'menu_do_site_menu_visitantes' | 'menu_do_site_menu_assinantes' | 'menu_do_site_menu_visitantes_submenu' | 'menu_do_site_menu_assinantes_submenu',
    paiGlobal: boolean,
  ) => {
    for (const l of linhas) {
      const pai = paiGlobal ? sql`${globalId}::integer` : sql`${l.pai}::varchar`
      await db.execute(sql`
        INSERT INTO ${sql.identifier(tabela)} ("_order", "_parent_id", "id", "rotulo", "acao", "link", "oculto", "chave")
        VALUES (${l.ordem}, ${pai}, ${l.id}, ${l.rotulo}, ${l.acao}, ${l.link}, ${l.oculto}, ${l.chave})`)
    }
  }
  const visitantes = achatar(menus.visitantes)
  const assinantes = achatar(menus.assinantes)
  await grava(visitantes.itens, 'menu_do_site_menu_visitantes', true)
  await grava(visitantes.subitens, 'menu_do_site_menu_visitantes_submenu', false)
  await grava(assinantes.itens, 'menu_do_site_menu_assinantes', true)
  await grava(assinantes.subitens, 'menu_do_site_menu_assinantes_submenu', false)
  await db.execute(sql`UPDATE "menu_do_site" SET "esconder_promocao" = ${menus.esconderPromocao} WHERE "id" = ${globalId}`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP TABLE "menu_do_site_menu_visitantes_submenu" CASCADE;
  DROP TABLE "menu_do_site_menu_visitantes" CASCADE;
  DROP TABLE "menu_do_site_menu_assinantes_submenu" CASCADE;
  DROP TABLE "menu_do_site_menu_assinantes" CASCADE;
  ALTER TABLE "menu_do_site" DROP COLUMN "esconder_promocao";
  DROP TYPE "public"."enum_menu_do_site_menu_visitantes_acao";
  DROP TYPE "public"."enum_menu_do_site_menu_visitantes_submenu_acao";
  DROP TYPE "public"."enum_menu_do_site_menu_assinantes_acao";
  DROP TYPE "public"."enum_menu_do_site_menu_assinantes_submenu_acao";`)
}
