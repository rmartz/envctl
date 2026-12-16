# envctl — repository conventions

envctl is a personal, `gh`-style CLI for managing deploy configuration and
provider secrets across projects. See [the vision](https://github.com/rmartz/envctl/issues/1)
for the overall design.

These are envctl-specific conventions; general engineering and Git/PR workflow
rules are not repeated here.

## Common Commands

Always use `pnpm` (never `npm` or `yarn`).

```bash
pnpm build                  # Compile to dist/ (tsc) and chmod the envctl bin
pnpm typecheck              # Type-check src/ and eslint-rules/ (tsc --noEmit)
pnpm lint                   # ESLint (fails on any warning)
pnpm format                 # Prettier --write
pnpm run format:check       # Prettier --check
pnpm run test:ts            # Run the Vitest suite
pnpm run check:file-length  # File-length ratchet
```

Releases run through the fleet's shared
[semantic-release-ci](https://github.com/rmartz/semantic-release-ci) workflows:
[`release.yml`](.github/workflows/release.yml) releases on push to `main`, and
[`release-check.yml`](.github/workflows/release-check.yml) (check
`release-check / release-check`) proves `.releaserc.json` still works with the
shared toolchain on every PR. The toolchain (`semantic-release`, its plugins, the
changelog preset) is **not** in this repo's `package.json` — never add it back,
and never reintroduce a local render script or a `semantic-release --dry-run` job
as a release guard.

The remaining hygiene checks — action pins, package pins, AGENTS.md/CLAUDE.md
pairing, OKF docs frontmatter + index navigability + link integrity, and
merge-conflict markers — run in CI via [`rmartz/repo-hygiene-action`](https://github.com/rmartz/repo-hygiene-action)
(see `.github/workflows/repo-hygiene.yml`, configured in `.repo-hygiene.yml`),
rather than as per-repo scripts. Updates to the check logic arrive via Dependabot
bumps of the pinned action.

The read-only PR content policy checks (such as CI-loosening detection) run via [`rmartz/pr-policy-action`](https://github.com/rmartz/pr-policy-action)
in [`pr-policy.yml`](.github/workflows/pr-policy.yml), which posts the
`pr-policy` check. It passes `skip-uat: true`: envctl skips UAT by choice
(the CLI it ships is user-facing, so this is a decision, not a claim there's
nothing to test).

[`bot-automerge.yml`](.github/workflows/bot-automerge.yml) arms auto-merge on
eligible bot PRs. Each other PR is driven to merge by the session that opened it.

## Agent Directive Files

Directives for AI coding agents live in **`AGENTS.md`** — the single source of
truth. `CLAUDE.md` is a thin wrapper that imports it, so there is exactly one
place to edit and no duplicate copy to fall out of sync.

- **All directives go in `AGENTS.md`.** Write and edit conventions here, never
  in `CLAUDE.md`.
- **Pairing.** Every `AGENTS.md` must have a companion `CLAUDE.md` in the same
  directory, and every `CLAUDE.md` must have a companion `AGENTS.md`.
- **`CLAUDE.md` is a bare wrapper.** Its only content is the Claude Code import
  line `@AGENTS.md` (blank lines aside) — no directives, no other text. Use the
  `@` import, **not** a symlink: a symlinked `CLAUDE.md` is rejected.

  Maintaining `CLAUDE.md` as a full copy of `AGENTS.md` invites silent drift —
  the two diverge and it stops being clear which one an agent actually reads.
  The `@AGENTS.md` import keeps `CLAUDE.md` valid for Claude Code while leaving
  `AGENTS.md` as the one editable source.

  Enforced by the `md-pairing` check in
  [`rmartz/repo-hygiene`](https://github.com/rmartz/repo-hygiene) (run via
  `.github/workflows/repo-hygiene.yml`).

## Preventing Recurrence

A real review finding, whether from a person, a bot, a self-review or a CI
failure, is two jobs: fix this instance, then make the next one impossible to
merge. For the second, take the first rung below that can catch the mistake
reliably, meaning it tells the wrong form from the right one without false
alarms:

1. **Design it out.** Change a type, signature or module boundary so the
   mistake can't be written: a narrower type, a required parameter, one owning
   function instead of copies.
2. **Turn on an existing check.** A stricter `tsconfig` flag, a core ESLint or
   typescript-eslint rule, or a `no-restricted-syntax` / `no-restricted-imports`
   entry in `eslint.config.mjs` whose message names the right move.
3. **Write a custom rule** in the local plugin, [`eslint-rules/`](eslint-rules/AGENTS.md).
   This is the strongly favored rung whenever the mistake shows in the syntax
   tree or the types and no existing rule fits: a rule and its `RuleTester`
   spec cost about what the prose would, and then run on every PR for free.
4. **Another automated check.** A test that pins the behavior, a `scripts/`
   check run in CI, or a repo-hygiene check for things outside source code.
5. **Prose, last.** A comment at the trap, or a line in this file, only for
   judgment no check can make (naming quality, where to split a module, test
   design). Prose works only when someone reads and heeds it.

A one-off that no reasonable rule could catch needs only the fix; say so.

When you add a rule or check:

- **Land it as an error, with every existing violation fixed** in the same PR.
  If that cleanup is too large for the PR at hand, open an issue carrying the
  ready rule and the violation count instead of a warning nobody acts on.
  (The repo-hygiene `okf` and `docs-links` checks seeded at `warn`, below,
  predate this.)
- **Delete the prose it replaces,** or cut it to a pointer at the rule. Two
  statements of one convention drift, and the prose is the one that goes stale.
- **Scope exceptions in config** (`files` / `ignores`), not with blanket
  disables. A single justified exception is
  `// eslint-disable-next-line <rule> -- <reason>`.
- **Record the rung** with the finding's triage: the rule or check that now
  prevents it, the issue that proposes it, or why none fits.

## TypeScript

- Strict mode throughout (`tsconfig` `strict: true`); no `any` or `@ts-ignore`
  (ESLint-enforced).
- Prefer `undefined` over `null` for absent/optional values (a manual judgment,
  not ESLint-enforced). Use `null` for explicit "not found" sentinel returns
  (e.g. `getLatestDeployment()` returning `VercelDeployment | null`) and where an
  external API requires it.
- Favor `async`/`await` over `.then()` chains (ESLint-enforced).

## Code Conventions

ESLint enforces these (see `eslint.config.mjs`): **named exports** (no default
export), **no IIFEs**, module-level `import type { … }` over inline
`import("…").Type`, and **no spurious variables** (`local/no-immediate-return`:
return the expression instead of a variable assigned only to be returned). A
dynamic `await import("…")` for conditionally loaded modules is still fine.

## File Organization

- **Source files**: keep under ~200 lines (split at ~240). ESLint `max-lines`
  hard-caps source at 480 and the `check:file-length` ratchet enforces it in CI.
  Split large files by logical concern.
- **Test files**: `src/__tests__/**/*.test.ts` (ESLint-enforced: a test
  elsewhere would ship in `dist/`, and a `.spec.ts` would never run). Specs for
  the local ESLint rules are the exception: they sit beside their rule in
  `eslint-rules/`. Keep
  under ~300 lines (split at ~360); 720 is the ratchet threshold for tests —
  oversized existing files must trend downward, and new additions cannot start
  above it. When a suite grows large, split it into a `{module}-tests/` directory
  with domain-specific files.

## Testing

- Use `describe`/`it` from Vitest; the `test()` alias is ESLint-banned.
- Test fixture generators use `make{Domain}()` (e.g. `makeProject()`), kept in
  `src/__tests__/fixtures.ts` or a co-located fixtures module.
- **Control inputs and outputs.** Assert against explicit, non-default values, so
  a passing test proves the value came from logic — not from an initializer
  (unless the test is specifically about defaults).
- **One reason to fail per test.** Assert a single logical outcome; if a test
  exercises two functions it should be testing their interaction explicitly.
- **Keep tests simple.** A failure should make it immediately obvious whether
  it's a bug or an intended behavior change.
- **Granularity scales with abstraction.** Pure utilities (parsers, mappers)
  warrant thorough edge-case coverage; orchestration code gets smoke tests that
  verify it wires the lower-level logic together, not a re-test of every edge case.

## Dependencies

- **Pin the full `major.minor.patch` in `package.json`.** Every entry in
  `dependencies` and `devDependencies` must specify a complete
  `major.minor.patch` version, even when using a range annotation — write
  `"prettier": "^3.8.4"`, never `"prettier": "^3"` or `"^3.8"`.

  **Why:** Dependabot only edits `package.json` when the new version falls
  outside the declared specifier. A partial pin like `^3` already satisfies any
  `3.x` release, so a minor/patch bump updates **only** `pnpm-lock.yaml` and
  leaves `package.json` untouched — making the dependency change invisible in a
  `package.json` diff. A full pin (`^3.8.4`) forces every bump to also bump the
  `package.json` specifier, so the update is explicitly visible and reviewable.
  This has happened before: a Prettier minor bump that required reformatting
  showed no `package.json` change.

  This applies to caret (`^`) and tilde (`~`) ranges as well as exact pins. The
  `engines` field (minimum-version constraints like `node: ">=26"`) is exempt —
  it is a compatibility floor, not a dependency pin.

  Enforced by the `package-pins` check in
  [`rmartz/repo-hygiene`](https://github.com/rmartz/repo-hygiene) (run via
  `.github/workflows/repo-hygiene.yml`).

## GitHub Actions

- **Pin every third-party action to a full commit SHA with a full
  `major.minor.patch` version comment.** Write
  `uses: actions/checkout@<40-char-sha> # v7.0.0` — never a bare tag such as
  `@v7`, and never a truncated comment such as `# v7`. The SHA pin defeats a
  moved-tag supply-chain attack (a compromised release that force-moves a tag to
  a malicious commit); the version comment lets Dependabot keep the SHA current,
  bumping both together. Dependabot is unreliable on partial version comments,
  so the full three-part version is required. Local composite actions
  (`./.github/actions/…`) are exempt. Enforced by the `action-pins` check in
  [`rmartz/repo-hygiene`](https://github.com/rmartz/repo-hygiene) (run via
  `.github/workflows/repo-hygiene.yml`).

## Documentation

- Keep documentation in sync with the code — outdated docs are worse than none.
- Reference pages for scripts and subsystems live under `docs/`, in Google's Open
  Knowledge Format (OKF): one markdown file per script or subsystem, each with
  YAML frontmatter (`type` required — `Script` / `Subsystem` / `Runbook`;
  `title`, `description`, `resource`, `tags` recommended).
- **`docs/index.md` is the bundle index** (OKF's canonical index file). Per OKF
  §8 a reserved `index.md` carries **no** frontmatter — not even `type` — save an
  optional bundle-root `okf_version` key (`docs/index.md` holds only
  `okf_version: "0.2"`). Every directory that holds docs has an `index.md` that
  links every non-index page in it, and every subdirectory's `index.md` is linked
  from its parent's — so a reader can navigate `docs/index.md` →
  `docs/example/index.md` → `docs/example/feature.md` to reach any page.
  `README.md` is free for general, non-index documentation. Cross-link related
  pages with plain markdown links.
- When you add or non-trivially change a script under `scripts/` or a subsystem,
  add or update its `docs/` page **and its `index.md` entry** in the same PR.
  Existing undocumented code is tech debt to migrate over time — this does not
  require unrelated backfill.
- Enforced by the `okf`, `okf-index`, and `docs-links` checks in
  [`rmartz/repo-hygiene`](https://github.com/rmartz/repo-hygiene) (run via
  `.github/workflows/repo-hygiene.yml`): OKF frontmatter on every page, full
  `index.md` navigability, and intra-doc body-link integrity. `okf` and
  `docs-links` are seeded at `warn` during adoption and flip to `error` in a
  follow-up once the remaining findings are fixed.
