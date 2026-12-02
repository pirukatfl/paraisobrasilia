import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { acharItem, toMenuConfig } from '../../src/lib/site/menu'
import { getTestPayload, resetDatabase, seedStaffUser } from '../helpers/seed'

describe('menu-do-site global (Menu do site)', () => {
  let payload: Payload
  let staff: Awaited<ReturnType<typeof seedStaffUser>>

  beforeAll(async () => {
    payload = await getTestPayload()
    await resetDatabase(payload)
    staff = await seedStaffUser(payload, { email: 'menu@teste.local', password: 'senha-de-teste-123' })
  })

  afterAll(async () => {
    await resetDatabase(payload)
  })

  const asStaff = (data: Record<string, unknown>) =>
    payload.updateGlobal({ slug: 'menu-do-site', overrideAccess: false, user: staff, data: data as never })

  it('anonymous visitors can read it (nothing secret in it); never saved = the original menus', async () => {
    const doc = await payload.findGlobal({ slug: 'menu-do-site', overrideAccess: false })
    const cfg = toMenuConfig(doc)
    expect(cfg.ocultos).toEqual([])
    expect(cfg.visitantes.map((i) => i.key)).toEqual(toMenuConfig(null).visitantes.map((i) => i.key))
    expect(acharItem(cfg.assinantes, 'link-externo')?.href).toBe('https://www.redtube.com.br/')
  })

  it('anonymous visitors and subscribers cannot change it', async () => {
    await expect(
      payload.updateGlobal({ slug: 'menu-do-site', overrideAccess: false, data: { esconderPromocao: true } as never }),
    ).rejects.toThrow(/permiss|forbidden|not allowed/i)
  })

  it('staff create, rename, hide items and add a submenu; the config follows', async () => {
    const saved = await asStaff({
      menuVisitantes: [
        { rotulo: 'Agenda', acao: 'pagina', link: '/', chave: 'festas' },
        { rotulo: 'Espaço', acao: 'pagina', link: '/espaco', chave: 'espaco', oculto: true },
        {
          rotulo: 'Novidades',
          acao: 'submenu',
          submenu: [
            { rotulo: 'Blog', acao: 'pagina', link: '/blog' },
            { rotulo: 'Instagram', acao: 'externo', link: 'https://instagram.com/paraiso' },
          ],
        },
      ],
      esconderPromocao: true,
    })
    expect(saved.menuVisitantes).toHaveLength(3)
    const cfg = toMenuConfig(await payload.findGlobal({ slug: 'menu-do-site', overrideAccess: false }))
    expect(cfg.visitantes.map((i) => i.key)).toEqual(['festas', expect.stringMatching(/^item-/)])
    expect(cfg.visitantes[1].children?.map((c) => [c.href, !!c.external])).toEqual([['/blog', false], ['https://instagram.com/paraiso', true]])
    expect(cfg.ocultos).toEqual(['espaco', 'promocao'])
    // the subscribers' list was left empty: the original menu
    expect(cfg.assinantes.map((i) => i.key)).toContain('minha-assinatura')
  })

  it('rejects links that are not safe or are missing', async () => {
    const um = (extra: Record<string, unknown>) => asStaff({ menuVisitantes: [{ rotulo: 'X', acao: 'pagina', link: '/x', ...extra }] })
    await expect(um({ link: 'javascript:alert(1)' })).rejects.toThrow()
    await expect(um({ link: '//evil.com' })).rejects.toThrow()
    await expect(um({ link: '/\\evil.com' })).rejects.toThrow()
    await expect(um({ link: 'espaco' })).rejects.toThrow()
    await expect(um({ link: '' })).rejects.toThrow()
    await expect(um({ acao: 'externo', link: 'javascript:alert(1)' })).rejects.toThrow()
    await expect(um({ acao: 'externo', link: '/espaco' })).rejects.toThrow()
    await expect(um({ submenu: [{ rotulo: 'Y', acao: 'pagina', link: 'javascript:alert(1)' }] })).rejects.toThrow()
    await expect(um({ rotulo: '' })).rejects.toThrow()
    // a group needs no link
    const ok = await um({ acao: 'submenu', link: undefined, submenu: [{ rotulo: 'Y', acao: 'pagina', link: '/y' }] })
    expect(ok.menuVisitantes?.[0]?.acao).toBe('submenu')
  })

  it('a duplicated row loses the original item name (only the first keeps it)', async () => {
    const saved = await asStaff({
      menuVisitantes: [
        { rotulo: 'A', acao: 'pagina', link: '/a', chave: 'contos' },
        { rotulo: 'A de novo', acao: 'pagina', link: '/a', chave: 'contos' },
      ],
    })
    expect(saved.menuVisitantes?.map((i) => i.chave ?? null)).toEqual(['contos', null])
  })
})
