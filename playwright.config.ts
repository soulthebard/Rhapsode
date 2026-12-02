/** Browser regression tests. They run against a production build served on its own port. */
import { defineConfig } from "@playwright/test";

// The one Node global used here. Declared locally so the project needs no Node type package.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const port = process.env.RHAPSODE_E2E_PORT ?? "4319";
const origin = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/browser",
  // Not `*.test.ts` or `*.spec.ts`, which Vitest would also pick up.
  testMatch: "**/*.e2e.ts",
  outputDir: "test-results",
  fullyParallel: true,
  // A failure should be looked at, not retried away.
  retries: 0,
  reporter: "list",
  use: {
    baseURL: origin,
    browserName: "chromium",
    viewport: { width: 1280, height: 800 },
    // The dark appearance is the baseline the existing tests were written against. Theme tests emulate others.
    colorScheme: "dark",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    url: origin,
    // Always this checkout's current code, never whatever already holds the port.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
