import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const serverOnlyMock = fileURLToPath(
  new URL("./tests/server-only.ts", import.meta.url),
);
const sourceDirectory = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^server-only$/, replacement: serverOnlyMock },
      { find: "@", replacement: sourceDirectory },
    ],
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
