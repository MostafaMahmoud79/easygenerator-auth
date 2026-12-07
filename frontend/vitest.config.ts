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
  },
});
