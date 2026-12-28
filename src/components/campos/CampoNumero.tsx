import { useLayoutEffect, useState, type ReactNode } from 'react'
import { Campo } from '@/components/campo'
import { agruparAlEscribir, escribirNumero, leerNumero, type TipoNumero } from '@/lib/numeros'

export interface CampoNumeroProps {
  etiqueta: ReactNode
  /** En la unidad del motor (los porcentajes, en fracción). `null` = todavía sin cargar. */
  valor: number | null
  onCambio: (valor: number) => void
  tipo: TipoNumero
  /** En la misma unidad que `valor`. */
  limites: { min: number; max: number }
  apoyo?: ReactNode
  /** Vaciar el campo es una respuesta válida (por ejemplo, «sin tope»). */
  onVaciar?: () => void
  id?: string
}

const iguales = (a: number | null, b: number | null) =>
  a === b || (a !== null && b !== null && Math.abs(a - b) <= Math.abs(a) * 1e-9)

/**
 * Un número que se escribe con coma o con punto. Mientras lo escrito no sea válido lo marca y no avisa a nadie: los
 * resultados siguen con el último valor bueno, y el error dice cuál es. Los montos llevan el punto de miles al escribir.
 */
export function CampoNumero({
  etiqueta,
  valor,
  onCambio,
  tipo,
  limites,
  apoyo,
  onVaciar,
  id,
}: CampoNumeroProps) {
  const escala = tipo === 'porcentaje' ? 100 : 1
  const escribir = (v: number | null) => (v === null ? '' : escribirNumero(v * escala, tipo))
  const [texto, setTexto] = useState(() => escribir(valor))
  const [propio, setPropio] = useState(valor)
  const [cursor, setCursor] = useState<{ campo: HTMLInputElement; posicion: number } | null>(null)

  // Al cambiarle el texto a un campo, el navegador manda el cursor al final.
  useLayoutEffect(() => {
    if (cursor && document.activeElement === cursor.campo)
      cursor.campo.setSelectionRange(cursor.posicion, cursor.posicion)
  }, [cursor])

  // Cambió desde afuera (otro control, un escenario, el BCRA): se muestra lo nuevo.
  if (!iguales(valor, propio)) {
    setPropio(valor)
    setTexto(escribir(valor))
  }

  function revisar(t: string): { valor: number } | { error: string } | 'vacio' {
    if (t.trim() === '') return onVaciar || valor === null ? 'vacio' : { error: 'Falta este dato.' }
    const leido = leerNumero(t, tipo)
    if (leido === null) return { error: 'Escribí un número.' }
    const n = leido / escala
    const limite = (v: number) => escribirNumero(v * escala, tipo)
    if (tipo === 'entero' && !Number.isInteger(n))
      return { error: 'Tiene que ser un número entero.' }
    if (n < limites.min) return { error: `Tiene que ser ${limite(limites.min)} o más.` }
    if (n > limites.max) return { error: `Tiene que ser ${limite(limites.max)} o menos.` }
    return { valor: n }
  }

  const resultado = revisar(texto)
  const error = typeof resultado === 'object' && 'error' in resultado ? resultado.error : null

  return (
    <Campo
      id={id}
      etiqueta={etiqueta}
      value={texto}
      inputMode={tipo === 'entero' ? 'numeric' : limites.min < 0 ? 'text' : 'decimal'}
      autoComplete="off"
      className="tabular-nums"
      apoyo={apoyo}
      error={
        error ? (valor === null ? error : `${error} Se calcula con ${escribir(valor)}.`) : undefined
      }
      onChange={(e) => {
        const campo = e.target
        let t = campo.value
        if (tipo !== 'porcentaje') {
          const agrupado = agruparAlEscribir(t, texto, campo.selectionStart ?? t.length)
          t = agrupado.texto
          setCursor({ campo, posicion: agrupado.cursor })
        }
        setTexto(t)
        const r = revisar(t)
        if (r === 'vacio') {
          if (onVaciar) {
            setPropio(null)
            onVaciar()
          }
        } else if ('valor' in r) {
          setPropio(r.valor)
          onCambio(r.valor)
        }
      }}
      onBlur={() => {
        if (typeof resultado === 'object' && 'valor' in resultado)
          setTexto(escribir(resultado.valor))
      }}
    />
  )
}
