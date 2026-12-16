// @ts-check
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

import { localPlugin } from "./eslint-rules/index.ts";

// Conventions from AGENTS.md (Code Conventions, TypeScript, Testing), enforced
// so review never has to catch them by eye. A later block that sets
// `no-restricted-syntax` replaces this list rather than adding to it, so such
// a block spreads it back in.
const conventionRestrictions = [
  {
    selector: "ExportDefaultDeclaration",
    message: "Use a named export, not a default export.",
  },
  {
    selector:
      "ExportSpecifier[exported.name='default'], ExportSpecifier[exported.value='default'], ExportAllDeclaration[exported.name='default'], ExportAllDeclaration[exported.value='default']",
    message: "Use a named export, not a default export.",
  },
  {
    selector: "TSImportType",
    message:
      'No inline import("…").Type — use a module-level `import type { … } from "…"`.',
  },
  {
    selector: "CallExpression > FunctionExpression.callee",
    message:
      "No IIFEs — extract a named helper or compute the value with a plain expression.",
  },
  {
    selector: "CallExpression > ArrowFunctionExpression.callee",
    message:
      "No IIFEs — extract a named helper or compute the value with a plain expression.",
  },
  {
    selector: "CallExpression[callee.property.name='then']",
    message: "Favor async/await over a .then() chain.",
  },
  {
    // Vitest globals are off, so every use of `test` goes through an import:
    // a named one, or a namespace (`v.test`), which this bans outright.
    selector:
      "ImportDeclaration[source.value='vitest'] :matches(ImportSpecifier[imported.name='test'], ImportSpecifier[imported.value='test'], ImportNamespaceSpecifier)",
    message:
      'Use it() from Vitest, not test(), and import it by name (`import { it } from "vitest"`).',
  },
];

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "**/*.config.ts",
      "eslint-rules/fixtures/**",
    ],
  },
  js.configs.recommended,
  {
    // Library + CLI source, and the local ESLint plugin. Type-aware rules need
    // a tsconfig that includes these files: tsconfig.eslint.json widens the
    // build config to cover tests, and eslint-rules/ has its own project.
    files: ["src/**/*.ts", "eslint-rules/**/*.ts"],
    extends: [...tseslint.configs.recommendedTypeChecked],
    plugins: { local: localPlugin },
    languageOptions: {
      globals: { ...globals.node },
      parserOptions: {
        project: ["./tsconfig.eslint.json", "./eslint-rules/tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Type-only imports go through a module-level `import type` (never inline
      // `import("…").Type`, banned below via no-restricted-syntax).
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "separate-type-imports" },
      ],
      "@typescript-eslint/no-import-type-side-effects": "error",
      "no-restricted-syntax": ["error", ...conventionRestrictions],
      "local/no-immediate-return": "error",
      // Source-level half of the file-length ratchet (CI backstop is
      // scripts/check-file-length.mjs). Hard ceiling at 2x the 240 split point.
      "max-lines": [
        "error",
        { max: 480, skipBlankLines: false, skipComments: false },
      ],
    },
  },
  {
    // Tests — longer ceiling, matching the ratchet's test limit. The two
    // type-checked rules below misfire on standard vitest mock idioms:
    // `vi.mocked(obj.method)` (unbound-method) and mock `Response.json/text`
    // that mirror the real async signature without awaiting (require-await).
    files: [
      "src/**/*.test.ts",
      "src/__tests__/**/*.ts",
      "eslint-rules/**/*.test.ts",
    ],
    rules: {
      "max-lines": ["error", { max: 720 }],
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/require-await": "off",
    },
  },
  {
    // A test outside src/__tests__/ is compiled into dist/ (tsconfig.json
    // excludes only that directory), and a `.spec.ts` never runs (Vitest
    // collects `*.test.ts`).
    files: ["src/**/*.test.ts", "src/**/*.spec.ts"],
    ignores: ["src/__tests__/**/*.test.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...conventionRestrictions,
        {
          selector: "Program",
          message:
            "Test files are `src/__tests__/**/*.test.ts`: move this file there, with the .test.ts extension.",
        },
      ],
    },
  },
  {
    // Repo-level JS scripts (the CI gates themselves) — node globals, no
    // type-aware rules since they sit outside the TS project.
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { ...globals.node } },
  },
);
