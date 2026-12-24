import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * `cn()` del registro, con tailwind-merge 3 (la versión para Tailwind 4).
 *
 * Sin declarar la escala tipográfica M3 (`text-m3-<rol>-<tamaño>`, ver `estilo-base.css`),
 * tailwind-merge ve `text-m3-label-lg` como un COLOR de texto: al convivir con `text-primary` en el
 * mismo `cn()` borra una de las dos (el tamaño M3 nunca se aplica) y tampoco la deduplica contra el
 * `text-sm` de quien llama. Declarada en el namespace `text` del tema se comporta como cualquier
 * otro tamaño: el último gana.
 *
 * En tailwind-merge 3 la extensión va por `extend.theme`, con los namespaces de variables de
 * Tailwind 4 (`text`, `shadow`, `ease`). La duración no tiene namespace de tema en Tailwind 4 (las
 * `duration-m3-*` son `@utility`), así que esa va como grupo de clases.
 *
 * Las apps instalan este archivo como `<lib>/utils` (alias `utils` de su components.json).
 */
const ROLES_M3 = ['display', 'headline', 'title', 'body', 'label'] as const
const TAMANOS_M3 = ['lg', 'md', 'sm'] as const
const ESCALA_M3 = ROLES_M3.flatMap((rol) => TAMANOS_M3.map((t) => `m3-${rol}-${t}`))

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ESCALA_M3,
      // `shadow-m3-1…5`: sin esto, el `shadow-none` de quien llama no pisa la elevación de la primitiva.
      shadow: ['m3-1', 'm3-2', 'm3-3', 'm3-4', 'm3-5'],
      ease: [
        'm3-standard',
        'm3-emphasized',
        'm3-emphasized-decelerate',
        'm3-emphasized-accelerate',
      ],
    },
    classGroups: {
      duration: [{ duration: ['m3-short', 'm3-medium', 'm3-long'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
