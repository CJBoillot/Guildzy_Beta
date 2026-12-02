/**
 * Runs before `next build`. On a Vercel production build it applies pending
 * migrations first, so a failed migration fails the build and the previous
 * build stays live. Everywhere else (local, CI, previews) it does nothing.
 */
import { spawnSync } from "node:child_process";

if (process.env.VERCEL_ENV !== "production") {
  console.log("predeploy: not a production build, skipping migrations.");
  process.exit(0);
}

const run = spawnSync("npx", ["tsx", "scripts/migrate.mts"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(run.status ?? 1);
