// Tells TypeScript about the test settings below
/// <reference types="vitest/config" />
// Tailwind CSS plugin for Vite
import tailwindcss from '@tailwindcss/vite'
// React plugin for Vite
import react from '@vitejs/plugin-react'
// Helper that gives type hints for the config
import { defineConfig } from 'vite'

// Build and test settings
export default defineConfig({
  // GitHub Pages serves the site from /<repo>/, set VITE_BASE=/SupplyTrust/ when building for it.
  // GitHub Pages serves the site from /<repo>/, set VITE_BASE=/SupplyTrust/ when building for it.
  // Base URL of the site (default: the root)
  base: process.env.VITE_BASE ?? '/',
  // Enable React and Tailwind
  plugins: [react(), tailwindcss()],
  // Settings for the Vitest test runner
  test: {
    // Run tests in a simulated browser (jsdom)
    environment: 'jsdom',
    // describe/it/expect available without imports
    globals: true,
    // File that runs before every test file
    setupFiles: './src/test/setup.ts',
    // Do not process CSS in tests (faster)
    css: false,
    // Code-coverage report settings
    coverage: {
      // Use V8's built-in coverage
      provider: 'v8',
      // Documented coverage scope: reusable components and pure domain logic.
      // Documented coverage scope: reusable components and pure domain logic.
      // Measure these folders
      include: ['src/components/**', 'src/lib/**'],
      // Do not measure the tests themselves
      exclude: ['src/**/*.test.*'],
    },
  },
})
