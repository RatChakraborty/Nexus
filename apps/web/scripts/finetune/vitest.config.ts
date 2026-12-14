import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const web = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// Runs the fine-tuning helpers (dataset build, scoring) with the app's path aliases.
export default defineConfig({
  root: web,
  resolve: { alias: { "@content": path.join(web, "..", "..", "content"), "@": web } },
  test: { environment: "node", include: ["scripts/finetune/**/*.test.ts"], testTimeout: 60_000 },
});
