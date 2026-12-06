import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
const __dirname = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });
export default [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  // Node build scripts (CommonJS)
  { files: ["deploy/**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  // build output and generated files
  { ignores: [".next/**", "node_modules/**", "scripts/**", "docs/**", "out/**", "deploy/_worker.js", "next-env.d.ts"] },
];
