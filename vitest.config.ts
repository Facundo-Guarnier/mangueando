import { defineConfig } from 'vitest/config'
import path from 'node:path'
import pkg from './package.json'

// Tests unitarios e integración (jsdom). E2E (Playwright) y RLS (contra la base local) tienen
// su propio runner y ⊥ se colectan acá: importan `@playwright/test` y revientan al colectarse.
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['tests/setup.ts'],
    // `@material/material-color-utilities` publica ESM con imports internos sin extensión, que Node no resuelve: se procesa
    // con Vite. Lo traen los ítems `selector-tema` y `tema-dinamico` del registro; sin esto falla todo test que importe la
    // app. Si el paquete no está instalado, no hace nada.
    server: { deps: { inline: ['@material/material-color-utilities'] } },
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'tests/pwa/**', 'tests/rls/**', '**/node_modules/**', '**/dist/**'],
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/**/*.test.{ts,tsx}'],
    },
  },
})
