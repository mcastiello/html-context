import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig({
  files: ["src/**/*.ts"],
  extends: [
    js.configs.recommended,
    tseslint.configs.recommended,
    stylistic.configs.customize({
      arrowParens: true,
      braceStyle: "1tbs",
      jsx: false,
      quoteProps: "as-needed",
      quotes: "double",
      semi: true,
    }),
  ],
});
