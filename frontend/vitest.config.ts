import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Pure logic runs in node; component tests opt into jsdom with a
    // `// @vitest-environment jsdom` comment at the top of the file.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // A machine-wide NODE_ENV=production would otherwise load React's
    // production build, which cannot run component tests.
    env: { NODE_ENV: 'test' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only mounts <App /> into index.html; type-only files have no code.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/vite-env.d.ts', 'src/api/types.ts'],
      reporter: ['text', 'text-summary', 'lcov'],
      // Every line and branch is exercised; a change that drops below fails the run.
      thresholds: { 100: true },
    },
  },
});
