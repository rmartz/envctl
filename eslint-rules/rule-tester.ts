import { RuleTester } from "@typescript-eslint/rule-tester";
import { afterAll, describe, it } from "vitest";

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

/**
 * A RuleTester with type information. Each case is linted as
 * `fixtures/file.ts`, which `fixtures/tsconfig.json` includes, so a rule can
 * call `ESLintUtils.getParserServices` when the syntax alone would misfire.
 */
export const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: {
      project: "./tsconfig.json",
      tsconfigRootDir: `${import.meta.dirname}/fixtures`,
    },
  },
});
