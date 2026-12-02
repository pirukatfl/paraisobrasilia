import { expect, test, type Page } from '@playwright/test'

import { staffApi } from './helpers/api'
import { loginAsAssinante } from './helpers/assinante'
import { abrirMinhaConta, MENU_PADRAO_RESET, menuPadraoComOcultos } from './helpers/menu'

// Menu do site (novo planejamento 2026-11-01; editable since quick menu-editavel, 2026-12-02): staff create, rename, reorder,
// hide and link the menu items in the panel, and the external link is a members-only entry: it must never reach the public
// menu, the footer, the sitemap or the HTML of a logged-out visitor.
test.describe.configure({ mode: 'serial' })

const PASSWORD = 'senha-provisoria-1'
const SUB = { email: 'menu-site@teste.local', name: 'Menu Site' }
const EXTERNAL = 'https://www.redtube.com.br/'
const RESET = MENU_PADRAO_RESET

test.beforeAll(async ({ request }) => {
  const api = await staffApi(request)
  await api.deleteAll('assinantes')
  await api.updateGlobal('menu-do-site', RESET)
  const mensal = (await api.findPlans()).find((p) => p.name === 'Mensal')!
  const { id } = await api.createAssinante({ ...SUB, password: PASSWORD })
  await api.createSubscription({ assinante: id, plan: mensal.id, startsAt: new Date().toISOString() })
  await api.dispose()
})

test.afterAll(async ({ request }) => {
  const api = await staffApi(request)
  await api.updateGlobal('menu-do-site', RESET)
  await api.deleteAll('assinantes')
  await api.dispose()
})

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: 'pb_age_ok', value: '1', url: baseURL! }])
})

/** The header menu as the visitor sees it: the inline nav on desktop, the opened panel on mobile. */
async function headerMenu(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    return page.getByRole('navigation', { name: 'Menu' })
  }
  return page.getByRole('navigation', { name: 'Principal' })
}

test('logged out: the external link is nowhere (menu, footer, HTML, sitemap)', async ({ page, request, isMobile }) => {
  await page.goto('/')
  const menu = await headerMenu(page, isMobile)
  await expect(menu.getByRole('link', { name: 'Contato' })).toBeVisible()
  await expect(menu.getByRole('link', { name: /Pornô grátis/ })).toHaveCount(0)
  await expect(page.locator('a[href*="redtube"]')).toHaveCount(0)
  await expect(page.locator('footer').getByText(/Pornô grátis/)).toHaveCount(0)

  for (const path of ['/', '/contato', '/modelos', '/assine-ja']) {
    const html = await (await request.get(path, { headers: { Cookie: 'pb_age_ok=1' } })).text()
    expect(html.toLowerCase(), path).not.toContain('redtube')
  }
  const sitemap = await (await request.get('/sitemap.xml')).text()
  expect(sitemap.toLowerCase()).not.toContain('redtube')
})

test('logged in: Pornô grátis sits in the Vídeos group (no link), opens a new tab with safe rel, above Amadores', async ({
  page,
  isMobile,
}) => {
  await loginAsAssinante(page, SUB.email, PASSWORD)
  const menu = await headerMenu(page, isMobile)
  await expect(menu.getByRole('link', { name: 'Vídeos', exact: true })).toHaveCount(0)
  if (!isMobile) await menu.getByRole('button', { name: 'Vídeos', exact: true }).click()
  const link = menu.getByRole('link', { name: 'Pornô grátis' })
  await expect(link).toHaveAttribute('href', EXTERNAL)
  await expect(link).toHaveAttribute('target', '_blank')
  const rel = (await link.getAttribute('rel')) ?? ''
  for (const token of ['noopener', 'noreferrer', 'nofollow']) expect(rel).toContain(token)
  await expect(menu.getByRole('link', { name: 'Amadores', exact: true })).toHaveAttribute('href', '/videos-amadores')

  await abrirMinhaConta(menu)
  await expect(menu.getByRole('button', { name: 'Sair' })).toBeVisible()
  // still not in the footer
  await expect(page.locator('footer a[href*="redtube"]')).toHaveCount(0)
})

test('staff turn the external link off and it leaves the logged-in menu at once', async ({ page, request, isMobile }) => {
  const api = await staffApi(request)
  await api.updateGlobal('menu-do-site', menuPadraoComOcultos(['link-externo']))
  await api.dispose()

  await loginAsAssinante(page, SUB.email, PASSWORD)
  const menu = await headerMenu(page, isMobile)
  await abrirMinhaConta(menu)
  await expect(menu.getByRole('button', { name: 'Sair' })).toBeVisible()
  await expect(menu.getByRole('link', { name: /Pornô grátis/ })).toHaveCount(0)
  await expect(page.locator('a[href*="redtube"]')).toHaveCount(0)

  const again = await staffApi(request)
  await again.updateGlobal('menu-do-site', RESET)
  await again.dispose()
})

test('hidden items leave the header menu, the mobile menu and the footer; the page still opens', async ({
  page,
  request,
  isMobile,
}) => {
  const api = await staffApi(request)
  await api.updateGlobal('menu-do-site', menuPadraoComOcultos(['espaco', 'galeria', 'quem-somos', 'assine-ja']))

  await page.goto('/')
  const menu = await headerMenu(page, isMobile)
  await expect(menu.getByRole('link', { name: 'Contato' })).toBeVisible()
  for (const name of ['Espaço', 'Galeria', 'Quem somos', 'Assine Já', 'Normas', 'Amadoras']) {
    await expect(menu.getByRole('link', { name, exact: true }), name).toHaveCount(0)
  }
  const footer = page.getByRole('navigation', { name: 'Rodapé' })
  await expect(footer.getByRole('link', { name: 'Contato' })).toBeVisible()
  for (const name of ['Espaço', 'Galeria', 'Quem somos', 'Assine Já', 'Normas', 'Regras', 'Dicas']) {
    await expect(footer.getByRole('link', { name, exact: true }), name).toHaveCount(0)
  }
  // "Dicas Hot" is a different item from Quem somos → Dicas
  await expect(footer.getByRole('link', { name: 'Dicas Hot' })).toBeVisible()
  expect((await page.goto('/espaco'))?.status()).toBe(200)

  // showing it again
  await api.updateGlobal('menu-do-site', RESET)
  await api.dispose()
  await page.goto('/')
  const back = await headerMenu(page, isMobile)
  await expect(back.getByRole('link', { name: 'Espaço', exact: true })).toBeVisible()
})

test('staff rename one item, move another, add an item with a submenu and hide one: header (desktop and phone) and footer follow', async ({
  page,
  request,
  isMobile,
}) => {
  const api = await staffApi(request)
  // The original visitors' menu as rows, edited the way the panel does it
  const base = menuPadraoComOcultos([]).menuVisitantes as { chave?: string; rotulo?: string; oculto?: boolean }[]
  const por = (chave: string) => base.find((i) => i.chave === chave)!
  await api.updateGlobal('menu-do-site', {
    menuVisitantes: [
      { ...por('festas'), rotulo: 'Agenda' }, // renamed
      por('contato'), // moved up, right after Agenda
      { rotulo: 'Novidades', acao: 'submenu', submenu: [{ rotulo: 'Blog da casa', acao: 'pagina', link: '/espaco' }] }, // new, with a submenu
      { ...por('espaco'), oculto: true }, // hidden
      ...base.filter((i) => !['festas', 'contato', 'espaco'].includes(i.chave!)),
    ],
  })

  await page.goto('/')
  const menu = await headerMenu(page, isMobile)
  const topo = menu.getByRole('link', { name: 'Agenda', exact: true })
  await expect(topo).toHaveAttribute('href', '/')
  await expect(menu.getByRole('link', { name: 'Festas', exact: true })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: 'Espaço', exact: true })).toHaveCount(0)
  // order: Agenda, Contato, Novidades (group), Quem somos...
  const ordem = isMobile
    ? await menu.locator(':scope > ul > li > a, :scope > ul > li > p').allTextContents()
    : await menu.locator(':scope > ul > li').allTextContents()
  const nomes = ordem.map((t) => t.trim())
  expect(nomes.slice(0, 3).map((t) => t.replace(/\s+/g, ' '))).toEqual(['Agenda', 'Contato', 'Novidades'])
  expect(nomes.indexOf('Quem somos')).toBeGreaterThan(2)
  // the submenu of the new group
  if (!isMobile) await menu.getByRole('button', { name: 'Novidades', exact: true }).click()
  await expect(menu.getByRole('link', { name: 'Blog da casa' })).toHaveAttribute('href', '/espaco')

  // footer: renamed item renamed, hidden one gone, the new one is not an original item
  const footer = page.getByRole('navigation', { name: 'Rodapé' })
  await expect(footer.getByRole('link', { name: 'Agenda', exact: true })).toHaveAttribute('href', '/')
  await expect(footer.getByRole('link', { name: 'Festas', exact: true })).toHaveCount(0)
  await expect(footer.getByRole('link', { name: 'Espaço', exact: true })).toHaveCount(0)
  await expect(footer.getByRole('link', { name: /Novidades|Blog da casa/ })).toHaveCount(0)
  await expect(footer.getByRole('link', { name: 'Contato' })).toBeVisible()

  await api.updateGlobal('menu-do-site', RESET)
  await api.dispose()
  await page.goto('/')
  const back = await headerMenu(page, isMobile)
  await expect(back.getByRole('link', { name: 'Festas', exact: true })).toBeVisible()
  await expect(back.getByRole('link', { name: 'Espaço', exact: true })).toBeVisible()
  await expect(back.getByRole('link', { name: 'Agenda', exact: true })).toHaveCount(0)
})

test('the panel API refuses links that leave the site or run code', async ({ request }) => {
  const api = await staffApi(request)
  for (const link of ['javascript:alert(1)', '//evil.example', '/\\evil.example', 'espaco']) {
    const res = await request.post('/api/globals/menu-do-site', {
      headers: api.headers,
      data: { menuVisitantes: [{ rotulo: 'X', acao: 'pagina', link }] },
    })
    expect(res.status(), link).toBe(400)
  }
  const externo = await request.post('/api/globals/menu-do-site', {
    headers: api.headers,
    data: { menuAssinantes: [{ rotulo: 'X', acao: 'externo', link: 'javascript:alert(1)' }] },
  })
  expect(externo.status()).toBe(400)
  // nothing was saved: still the original menu
  const doc = (await (await request.get('/api/globals/menu-do-site')).json()) as { menuVisitantes?: unknown[] }
  expect(doc.menuVisitantes ?? []).toHaveLength(0)
  await api.dispose()
})
