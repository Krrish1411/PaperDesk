# AGENTS.md — PaperDesk Memory & Execution Rules

Follow these rules strictly on every task in this repository:

## 1. BEFORE ANY TASK
- Always read `@memory/PROJECT_MAP.md`, `@memory/DO_NOT_BREAK.md`, and `@memory/STATE.md` first (and `@memory/DECISIONS.md` if relevant).

## 2. BEFORE EDITING CODE
- Briefly list (3–5 bullets) which files you will edit, what changes you will make, and confirm nothing in `memory/DO_NOT_BREAK.md` will break.

## 3. AFTER EVERY CODE UPDATE (AUTOMATICALLY, WITHOUT BEING ASKED)
1. Update `memory/STATE.md` (remove outdated items, update Done, Issues, and Next Steps).
2. Add a 2–3 bullet entry at the top of `memory/CHANGELOG.md` (keep only the latest 10 entries).
3. If a new working feature was completed, add it to `memory/DO_NOT_BREAK.md`.
4. Update `memory/PROJECT_MAP.md` or `memory/DECISIONS.md` only if file connections, stack, or key decisions changed.

## 4. REPLY FORMAT
- Explain changes in short, simple bullet points (no heavy jargon).
- End your reply with a 1-line confirmation: `Memory synced: [list updated memory files].`
