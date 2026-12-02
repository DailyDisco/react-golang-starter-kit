import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { visualizer } from 'rollup-plugin-visualizer';
import path from 'path';

export default defineConfig({
  plugins: [
    // Please make sure that '@tanstack/router-plugin' is passed before '@vitejs/plugin-
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      routesDirectory: './app/routes',
      generatedRouteTree: './app/routeTree.gen.ts',
      routeFileIgnorePrefix: '-',
      quoteStyle: 'single',
    }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
    visualizer({
      filename: 'dist/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: Number(process.env.FRONTEND_PORT) || 5193,
    allowedHosts: true, // Allow all hosts for remote development
    hmr: {
      port: Number(process.env.FRONTEND_HMR_PORT) || 4193,
    },
    proxy: {
      '/api': {
        target: 'http://backend:8080',
        changeOrigin: true,
        // Don't rewrite - backend expects /api prefix
      },
      '/swagger': {
        target: 'http://backend:8080',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    // Mirror the dev-server proxy so `vite preview` (used by CI E2E runs
    // against the production build) keeps same-origin /api requests working.
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/swagger': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './app'),
    },
  },
  test: {
    globals: true,
    environment: 'happy-dom', // Faster than jsdom
    setupFiles: ['./app/test/setup.tsx', './app/test/vitest.setup.ts'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/e2e/**', // Exclude Playwright E2E tests
      '**/*.e2e.ts',
      '**/*.e2e.tsx',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'app/test/',
        'app/routeTree.gen.ts',
        '**/*.d.ts',
        '**/*.config.*',
        '**/types/**',
        '**/e2e/**',
      ],
      thresholds: {
        // Coverage thresholds - realistic for current codebase
        lines: 70,
        functions: 68,
        branches: 63,
        statements: 70,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;

          // Core React (match subpaths like react-dom/client, react/jsx-runtime, and scheduler)
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'vendor';
          }

          // Routing & Data Fetching
          if (id.includes('/node_modules/@tanstack/react-router')) return 'router';
          if (id.includes('/node_modules/@tanstack/react-query')) return 'query';

          // Radix UI primitives are left to Rollup's default chunking: forcing them
          // into radix-core/radix-extended groups produced a cross-chunk circular
          // import (runtime "ye is not a function" crash on module eval).

          // Charts (heavy - ~150KB)
          if (id.includes('/node_modules/recharts/')) return 'charts';

          // Animation (heavy - ~100KB)
          if (id.includes('/node_modules/framer-motion/')) return 'animation';

          // Forms
          if (
            id.includes('/node_modules/react-hook-form/') ||
            id.includes('/node_modules/@hookform/resolvers/') ||
            id.includes('/node_modules/zod/')
          ) {
            return 'forms';
          }

          // Utilities
          if (
            id.includes('/node_modules/clsx/') ||
            id.includes('/node_modules/tailwind-merge/') ||
            id.includes('/node_modules/date-fns/') ||
            id.includes('/node_modules/lucide-react/')
          ) {
            return 'utils';
          }

          // i18n
          if (
            id.includes('/node_modules/i18next/') ||
            id.includes('/node_modules/react-i18next/') ||
            id.includes('/node_modules/i18next-browser-languagedetector/')
          ) {
            return 'i18n';
          }

          // State management
          if (id.includes('/node_modules/zustand/')) return 'state';
        },
      },
    },
    sourcemap: true,
    reportCompressedSize: true,
  },
});
