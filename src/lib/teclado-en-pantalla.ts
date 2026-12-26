/** Achique mínimo para llamarlo teclado: la barra de direcciones que se esconde mueve unos 56 px. */
const UMBRAL_PX = 120

/** Publica `data-teclado="abierto"` en `<html>` mientras el teclado en pantalla está abierto: el shell esconde su barra. */
export function iniciarTecladoEnPantalla(): void {
  const vv = window.visualViewport
  if (!vv) return
  // El alto más grande visto para cada ancho: hay navegadores que achican la página junto con lo visible.
  const altoMaximo = new Map<number, number>()
  const medir = () => {
    const ancho = Math.round(vv.width * vv.scale)
    const alto = vv.height * vv.scale
    const maximo = Math.max(altoMaximo.get(ancho) ?? 0, alto, window.innerHeight)
    altoMaximo.set(ancho, maximo)
    const enCampo = document.activeElement?.matches('input, textarea, [contenteditable="true"]')
    if (enCampo && maximo - alto >= UMBRAL_PX) document.documentElement.dataset.teclado = 'abierto'
    else delete document.documentElement.dataset.teclado
  }
  vv.addEventListener('resize', medir)
  document.addEventListener('focusin', medir)
  document.addEventListener('focusout', () => requestAnimationFrame(medir))
  medir()
}
