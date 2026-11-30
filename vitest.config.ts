import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    deps: {
      // Process supernote-typescript through Vite (not Node's native ESM
      // loader) so the image-js alias below applies to its imports.
      inline: ["supernote-typescript"],
    },
  },
  resolve: {
    alias: {
      obsidian: fileURLToPath(
        new URL("./tests/obsidian-stub.ts", import.meta.url),
      ),
      // Same stub the esbuild bundle uses (see esbuild.config.mjs) -
      // supernote-typescript's vector-ink/conversion modules import
      // image-js at module scope, and the lockfile stays image-js-free.
      "image-js": fileURLToPath(
        new URL("./src/shared/image-js-stub.ts", import.meta.url),
      ),
    },
  },
});
