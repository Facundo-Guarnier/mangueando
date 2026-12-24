import { describe, it, expect } from 'vitest'
import es from '@/i18n/locales/es.json'
import en from '@/i18n/locales/en.json'

/**
 * El modo en que una app traducida se pudre:
 *
 * alguien agrega una clave al idioma base, ⊥ la agrega al otro, y ⊥ pasa nada visible — porque
 * `fallbackLng` la resuelve al idioma base. La app "funciona": el usuario en inglés lee una frase
 * en castellano en medio de la pantalla y nadie se entera. Es el mismo patrón que la cobertura de
 * Sonar en 0: la herramienta está, configurada para ⊥ decir nada.
 *
 * Estos tests son lo único que lo convierte en una falla.
 */

type Nodo = string | { [k: string]: Nodo }

function aplanar(obj: Record<string, Nodo>, prefijo = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const clave = prefijo ? `${prefijo}.${k}` : k
    return typeof v === 'string' ? [clave] : aplanar(v as Record<string, Nodo>, clave)
  })
}

const clavesEs = aplanar(es as Record<string, Nodo>).sort()
const clavesEn = aplanar(en as Record<string, Nodo>).sort()

describe('locales', () => {
  it('es y en tienen EXACTAMENTE las mismas claves', () => {
    const faltanEnIngles = clavesEs.filter((k) => !clavesEn.includes(k))
    const sobranEnIngles = clavesEn.filter((k) => !clavesEs.includes(k))

    // Los dos sentidos importan: lo que falta se ve como texto sin traducir, y lo que sobra es
    // una clave muerta que nadie va a borrar porque nadie sabe que quedó ahí.
    expect({ faltanEnIngles, sobranEnIngles }).toEqual({
      faltanEnIngles: [],
      sobranEnIngles: [],
    })
  })

  it('ninguna traducción quedó vacía', () => {
    const vacias = [
      ...aplanarValores(es as Record<string, Nodo>).filter(([, v]) => v.trim() === ''),
      ...aplanarValores(en as Record<string, Nodo>).filter(([, v]) => v.trim() === ''),
    ].map(([k]) => k)

    expect(vacias).toEqual([])
  })

  it('ninguna traducción al inglés quedó igual al castellano por olvido', () => {
    // Excepciones legítimas: iguales en los dos idiomas.
    const iguales = new Set(['noEncontrado.titulo', 'login.email'])

    const sinTraducir = clavesEs.filter((k) => {
      if (iguales.has(k)) return false
      return valor(es, k) === valor(en, k)
    })

    expect(sinTraducir).toEqual([])
  })

  it('las claves con {{count}} tienen sus DOS formas plurales en los dos idiomas', () => {
    // i18next resuelve `t('x.proyectos', {count})` a `x.proyectos_one` | `x.proyectos_other`.
    // Con solo una de las dos, el otro caso cae al fallback y aparece en el idioma equivocado.
    const bases = new Set(
      clavesEs
        .filter((k) => k.endsWith('_one') || k.endsWith('_other'))
        .map((k) => k.replace(/_(one|other)$/, ''))
    )

    for (const base of bases) {
      for (const claves of [clavesEs, clavesEn]) {
        expect(claves).toContain(`${base}_one`)
        expect(claves).toContain(`${base}_other`)
      }
    }
    // Que el test ⊥ pase por vacío si algún día se borran todos los plurales.
    expect(bases.size).toBeGreaterThan(0)
  })

  it('las interpolaciones {{x}} coinciden entre idiomas', () => {
    // Si `es` dice "{{count}} proyectos" y `en` dice "projects" sin la variable, el número
    // desaparece de la pantalla en inglés — y ⊥ hay error en ningún lado.
    const desalineadas: string[] = []

    for (const k of clavesEs) {
      const varsEs = variables(valor(es, k))
      const varsEn = variables(valor(en, k))
      if (varsEs.join(',') !== varsEn.join(',')) desalineadas.push(k)
    }

    expect(desalineadas).toEqual([])
  })
})

function aplanarValores(obj: Record<string, Nodo>, prefijo = ''): Array<[string, string]> {
  return Object.entries(obj).flatMap(([k, v]) => {
    const clave = prefijo ? `${prefijo}.${k}` : k
    return typeof v === 'string'
      ? ([[clave, v]] as Array<[string, string]>)
      : aplanarValores(v as Record<string, Nodo>, clave)
  })
}

function valor(obj: unknown, ruta: string): string {
  return ruta
    .split('.')
    .reduce<unknown>((acc, k) => (acc as Record<string, unknown>)?.[k], obj) as string
}

function variables(texto: string): string[] {
  return [...(texto ?? '').matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
}
