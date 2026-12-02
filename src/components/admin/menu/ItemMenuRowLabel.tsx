'use client'

import { useRowLabel } from '@payloadcms/ui'

type Linha = { rotulo?: string | null; oculto?: boolean | null; submenu?: unknown[] | null }

/**
 * Title of each row of the menu lists in "Menu do site": the item's text, then (muted) what matters at a glance:
 * "escondido" and how many items its submenu holds. Rows start collapsed, so the whole menu reads as one short list.
 */
export function ItemMenuRowLabel() {
  const { data, rowNumber } = useRowLabel<Linha>()
  const rotulo = data?.rotulo?.trim() || `Item ${(rowNumber ?? 0) + 1}`
  const notas: string[] = []
  if (data?.oculto) notas.push('escondido')
  const filhos = Array.isArray(data?.submenu) ? data.submenu.length : 0
  if (filhos > 0) notas.push(filhos === 1 ? '1 no submenu' : `${filhos} no submenu`)
  return (
    <span style={{ display: 'inline-flex', gap: '0.5em', alignItems: 'baseline', opacity: data?.oculto ? 0.65 : 1 }}>
      <span style={{ fontWeight: 600 }}>{rotulo}</span>
      {notas.length > 0 && <span style={{ color: 'var(--theme-elevation-500)', fontSize: '0.875em' }}>· {notas.join(' · ')}</span>}
    </span>
  )
}
