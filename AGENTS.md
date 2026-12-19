# Repository Conventions

Conventions for human contributors and AI agents working on this repository.

## Style

- Terse technical prose. No emojis in commits, issues, PR comments, or code.
- TypeScript strict mode. No `any`, no `unknown` casts where avoidable, no `@ts-ignore`, no `@ts-expect-error`, no enums.
- ESM modules with `.js` suffix in import paths (Node16 resolution).
- Tabs for indentation. Double quotes for strings (matches Bun lint/fmt config).
- Tests use vitest with `#given .. #when .. #then` description style or plain `// given / // when / // then` body comments.

## Commands

Primary toolchain is Bun 1.5.0. npm remains supported for consumers that install with `npm ci`.

- `bun install` — install dependencies (creates/uses `bun.lock`).
- `npm ci` — consumer install from `package-lock.json`.
- `bun run test` / `npm test` — run vitest once.
- `bun run typecheck` — strict TypeScript check (`tsc`).
- `bun run check` — type check + Bun lint/fmt.
- `pi -e ./src/index.ts` — load the extension into a local pi session for manual smoke testing.

## Constraints

- No Bun APIs. Runtime is Node only.
- This extension does not register a new tool. It intercepts the host `bash` tool via `tool_call` and appends timeout policy via `before_agent_start`.
- Keep env var names compatible with senpi-mono: `PI_BASH_DEFAULT_TIMEOUT_SECONDS` and `PI_BASH_MAX_TIMEOUT_SECONDS`.
- No dependency on pi-coding-agent internal modules outside the documented public extension API in `@earendil-works/pi-coding-agent`.

## Don'ts

- No `git add -A` or `git add .`. Stage only the files you changed.
- No `git commit --no-verify`. No force pushes. No history rewriting on shared branches.
