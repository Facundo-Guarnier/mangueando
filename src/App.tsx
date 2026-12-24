import { SelectorTema } from '@/components/selector-tema'

/** Pantalla provisoria: las rutas y el shell llegan con el paso 3 de `plans/PRIMERA-VERSION-2026-12.md`. */
export default function App() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 bg-surface p-6 text-on-surface">
      <h1 className="text-m3-headline-md">Mangueando</h1>
      <p className="text-m3-body-lg text-on-surface-variant">
        Cuota o efectivo, y cuánto rinde tu plata en cada alternativa. Todavía en construcción.
      </p>
      <div>
        <SelectorTema />
      </div>
    </main>
  )
}
