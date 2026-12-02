import { defineConfig } from "@playwright/test";

const port = 3210;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.ts/,
  globalSetup: "./e2e/global-setup.ts",
  // The flow tests change the seeded accounts, so run in order.
  workers: 1,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    // Locally, PW_CHANNEL=chrome uses the installed browser.
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: {
    // The development server, so the test-only viewer is honoured.
    command: `npx next dev -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...(process.env as Record<string, string>),
      E2E_VIEWER_EMAIL: "on",
    },
  },
});
