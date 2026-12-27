import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  globalIgnores([".next/**", "next-env.d.ts", "playwright-report/**", "test-results/**", "coverage/**"]),
  js.configs.recommended,
  ts.configs.recommended,
  { files: ["scripts/*.mjs"], languageOptions: { globals: { console: "readonly", document: "readonly", window: "readonly", process: "readonly", URL: "readonly" } } },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "@next/next": next, "react-hooks": hooks },
    rules: {
      ...next.configs.recommended.rules,
      ...next.configs["core-web-vitals"].rules,
      ...hooks.configs.recommended.rules,
    },
  },
);
