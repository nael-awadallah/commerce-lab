import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: './test/support/global-setup.ts',
    // All files share one database, so they must not run at the same time.
    fileParallelism: false,
    // Vitest does not load .env. Real environment variables (CI) win.
    env: {
      DATABASE_URL:
        process.env.DATABASE_URL ??
        'postgres://commerce:commerce@localhost:5433/commerce_lab_test',
      REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
    },
  },
});
