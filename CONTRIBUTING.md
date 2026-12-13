# Contributing to PaperDesk

Thank you for helping improve PaperDesk!

## Principles
1. **Zero uploads & no runtime CDNs:** Every feature must run 100% client-side with locally bundled assets.
2. **Honesty over fake success:** Never claim cryptographic verification, compression savings, or AI magic that the code does not actually perform.
3. **Never break existing IDs:** Keep `#tool=<id>` links working when refactoring.
4. **Tests first for bugs:** Write a failing Vitest test before applying the fix.

## Local Workflow
```bash
npm ci
npm run dev
npm test
npm run build
```

## Pull Requests
- Keep commits small and focused.
- Run `npm test` and `npm run build` before opening a PR.
- Update `docs/TOOL_STATUS.md` if you verify or change a tool's behavior.
- For new tool ideas, add an entry to `docs/PENDING_FEATURES.md` first.
