/** Baja un texto como archivo, sin servidor. */
export function descargarTexto(nombre: string, contenido: string, tipo = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  // Después del clic: hay navegadores que empiezan a leer el archivo recién en la vuelta siguiente.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
