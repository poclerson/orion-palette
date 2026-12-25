# orion-palette — agent notes

MV3 WebExtension (TypeScript, bundled with esbuild, no framework) providing an Arc-style command palette for the Orion browser (Kagi, WebKit). Desktop/macOS only.

## Layout
- `src/background.ts` — service worker: MRU tracking, `commands.onCommand` → inject `overlay.js` (or toggle via message) → fallback `action.openPopup()`; handles all `BgRequest` messages.
- `src/overlay.ts` — injected on demand (never a declared content script); idempotent via `window.__orionPalette`.
- `src/popup.ts` / `static/popup.html` — same palette in the toolbar popup (for non-injectable pages).
- `src/options.ts` / `static/options.html` — shortcut recorder using `commands.update/reset`.
- `src/shared/palette.ts` — the UI (vanilla DOM). `styles.ts` CSS, `fuzzy.ts` scorer, `commands.ts` command list, `types.ts` messages.
- `src/shared/orion-apis.ts` — typings for Firefox-style APIs Orion implements but @types/chrome lacks (`search.search`, `commands.update/reset`).

## Orion API facts
- Coverage source: https://help.kagi.com/orion/browser-extensions/webext-api-coverage.html (data embedded as JSON in the page; parse `orion_macos.class`).
- Supported (macOS): tabs.* (query/update/remove/create/duplicate/move/reload/discard), windows.*, commands.onCommand/getAll/update/reset, action.openPopup, history.search, bookmarks.*, sessions.getRecentlyClosed/restore, scripting.executeScript, search.search, storage.*.
- NOT supported: tabs.group, tabGroups.*, search.query, commands.openShortcutSettings.
- Unverified in real Orion yet: `tabs.update({pinned})`, `favIconUrl` presence, whether ⌘T can be claimed by an extension command.
- Orion can install Safari web extensions too, but building one needs full Xcode (not installed).

## Testing
- `npm run typecheck && npm test && npm run build`.
- UI harness: `cp dist/overlay.js test/` then open `test/harness.html` (mocks `chrome.runtime`).
- Don't automate the user's real Orion tabs for mutating tests.

## History
- Started as a Raycast extension (AppleScript/JXA against Orion) — abandoned; see git history. AppleScript gotchas: `make new tab` always opens a new window; window close and last-tab close are ignored.
