import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "index.ts",
    firestore: "Firestore/index.ts",
    auth: "Auth/index.ts",
    storage: "Storage/index.ts",
    provider: "Provider/index.ts",
    common: "Common/index.ts",
    utilities: "Utilities/Index.ts",
    messaging: "Messaging/index.ts",
  },
  format: ["esm"],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  outDir: "dist",
  external: [
    "react",
    "react-dom",
    "react/jsx-runtime",
    /^firebase(\/.*)?$/,
    "uuid",
  ],
  esbuildOptions(options) {
    options.jsx = "automatic";
  },
});
