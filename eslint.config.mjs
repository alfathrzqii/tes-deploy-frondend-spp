import js from "@eslint/js";

export default [
  {
    ignores: ["dist/**", "node_modules/**", "src/**/*.ts", "src/**/*.tsx", "vite.config.ts"],
  },
  {
    ...js.configs.recommended,
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
    },
  },
];
