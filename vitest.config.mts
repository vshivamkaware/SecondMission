import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Many tests sign up dozens of accounts from one "connection", so the abuse limiter is off unless a test turns it on.
  test: { environment: "node", include: ["src/**/*.test.ts"], env: { SECONDMISSION_DISABLE_RATE_LIMITS: "1" } },
});
