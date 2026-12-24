import { defineConfig } from 'vitest/config'

// Configuration dédiée aux tests unitaires des modules purs (src/lib) : pas de plugins Make, pas de navigateur.
export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.js'] },
})
