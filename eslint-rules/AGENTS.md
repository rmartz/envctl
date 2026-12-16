# Local ESLint rules

This directory is the `local` ESLint plugin: rules written for this repository,
registered in `index.ts` and enabled in `/eslint.config.mjs` as
`local/<rule-name>`. A rule here is the favored way to stop a recurring review
finding that no existing rule catches (see "Preventing Recurrence" in the root
`AGENTS.md`).

## Writing a rule

- One rule per file, `<rule-name>.ts`, exporting a camelCase constant built
  with `createRule` (`create-rule.ts`), with its spec beside it as
  `<rule-name>.test.ts`. Register it in `index.ts` (alphabetical) and enable it
  in `/eslint.config.mjs`, scoped with `files`.
- Name the rule for what it forbids or requires (`no-…`, `require-…`). Its doc
  comment says **why** the pattern is a problem; its message says what to do
  instead, in one or two sentences.
- Judge from the syntax tree; reach for type information
  (`ESLintUtils.getParserServices`) only when the syntax alone would misfire.
  A rule that would need frequent disable comments is not reliable: narrow it.
- Add an auto-fix (`fixable: "code"`) whenever the correction is mechanical and
  safe. Report without a fix when fixing could lose a comment or change
  behavior.
- Node runs these files directly by stripping types (`package.json` here makes
  them ES modules), so imports use the `.ts` extension and only erasable syntax
  is allowed: no `enum`, no `namespace`, no parameter properties.
  `pnpm typecheck` checks them against `tsconfig.json` here.

## Testing a rule

- Use `ruleTester` from `rule-tester.ts`. It lints each case as
  `fixtures/file.ts`, with type information from `fixtures/tsconfig.json`.
- Cover the pattern's common shapes as `invalid` cases, including the exact
  code the finding was about, with `output` for the auto-fix (or
  `output: null` where none is offered). Cover the near misses it must leave
  alone as `valid` cases.
- `pnpm run test:ts` runs the specs with the rest of the suite;
  `pnpm exec vitest run eslint-rules` runs only these.

## Enabling a rule

- Enable it as `"error"`, never `"warn"`, and fix every existing violation in
  the PR that enables it, so `pnpm lint` stays at zero warnings
  (`pnpm exec eslint --fix .` applies an auto-fix).
- Then point the root `AGENTS.md` prose at the rule, and delete what the rule
  fully covers.
