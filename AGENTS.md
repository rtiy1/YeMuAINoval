# YeMu Agent repository guide

## Project layout

- The repository root is the local-workspace desktop product: `src` is the React app, `server` provides the local Bun + Express backend, `skills` holds Story Skills, and `src-tauri` is the Tauri v2 desktop shell.
- `packages/agent`, `packages/catalog`, `packages/ai`, `packages/utils`, `packages/wire`, `packages/snapcompact`, and `packages/natives` are the embedded runtime packages used by the desktop server.
- `src/agent-runtime.ts` is the boundary between the product and the embedded runtime.
- `src/prompts` contains model-facing prompts. Keep prompts in static Markdown files.
- A local folder is the single source of truth for a book (`yemu.json`, `正文/`, `大纲/`, `设定/`, `追踪/`, `参考资料/`, and `.yemu/` for snapshots, foreshadows, memories, relationships, and stats). `db.json` in the app data directory only holds runtime state (agent threads/tasks and encrypted local model settings).

## Development rules

- Use Bun 1.3.14 or newer for JavaScript and TypeScript tasks.
- Keep the product focused on local novel creation (do not reintroduce online auth, PostgreSQL, Redis, Docker deployment, Skill Market, `web_fetch`, or the full `packages/coding-agent` coding toolset).
- Keep novel agent tools pure JS (`glob`, `grep`, `read/write/edit_story_file`, `run_local_shell`, etc.) scoped to the active workspace; do not introduce Rust N-API native compilation requirements for novel tools.
- Keep model credentials encrypted in the app data directory (`AUTH_SECRET`), never inside a shareable book workspace folder.
- Use static imports where possible. Avoid `any` and inferred `ReturnType` aliases.
- Preserve third-party license and copyright notices in `LICENSE` and `NOTICE.md`.

## Verification

Run from the repository root:

```bash
bun run check
bun run test
bun run build
bun run desktop:runtime:verify
```

Use `bun run core:check` only when changing the embedded runtime itself.
