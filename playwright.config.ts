import { defineConfig } from "@playwright/test";

const port = 3210;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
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
    env: { E2E_VIEWER_EMAIL: "layout-test@example.test" },
  },
});
