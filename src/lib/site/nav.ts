/**
 * Site navigation (header menu, mobile menu; the footer lists a fixed set of the same items by key).
 * The menus are DATA since quick menu-editavel (2026-12-02): staff edit them in the panel (Menu do site), and the
 * original menus (Festas · Quem somos · Espaço · Galeria · ClassiSex · Contos · Dicas Hot · Vídeos · Contato · Assine Já ·
 * Área do assinante; for logged-in subscribers the members pages, Meus anúncios · Minha assinatura · Trocar senha and the
 * external link inside Vídeos; "Acessar versão anterior" last in both) are the defaults in menu.ts. Header picks the list
 * on the server; Nav groups the account keys under "Minha conta" and the menu components add Sair. The promotion is not a
 * menu item: it is a home section above "Como chegar" (PromocaoHome). Pinned by tests/e2e/menu-logado.spec.ts and
 * tests/e2e/menu-do-site.spec.ts.
 */
// Header: with 10 items the inline menu needs >= 1280 px (xl); below that the mobile menu is used.
import { MENU_VAZIO, type MenuConfig, type NavItem } from './menu'

export type { NavItem }

/** Menu for visitors (logged out). */
export function getNavItems(menu: MenuConfig = MENU_VAZIO): NavItem[] {
  return menu.visitantes
}

/** Menu for a logged-in subscriber: replaces the public list (quick menu-logado). Sair is added by the menu components. */
export function getMemberNavItems(menu: MenuConfig = MENU_VAZIO): NavItem[] {
  return menu.assinantes
}

/** Active state: exact match, a child path, or party pages under "Festas". */
export function isActivePath(href: string, pathname: string, exact = false): boolean {
  if (exact) return pathname === href
  if (href === '/') return pathname === '/' || pathname.startsWith('/festas/')
  return pathname === href || pathname.startsWith(`${href}/`)
}
