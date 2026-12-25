# orion-palette — agent notes

Raycast extension (TypeScript + React, `@raycast/api`) providing a command palette for Orion on macOS.

## Orion scripting facts (verified)
- Scriptable app: `tell application "Orion"`; dictionary at `/Applications/Orion.app/Contents/Resources/Orion.sdef`.
- Exposes: `tab` class with `name`, `URL`; window `current tab`; commands `make`, `do JavaScript` (+ standard suite: `close`, windows).
- No `pinned` property — pin/unpin and other UI actions must go through System Events menu items (Accessibility permission).
- JXA (`osascript -l JavaScript`) works and is preferred: bulk reads `w.tabs.name()` / `w.tabs.url()` are fast (~250 ms for 120 tabs).
- Current tab index: `Automation.getDisplayString(w.currentTab())` → `...windows.byId(ID).tabs.at(N)` (no `index` property on tabs).
- Switching: `w.currentTab = w.tabs.at(i)`, then raise window + activate.
- Windows with `visible: false` exist: Orion keeps windows the user CLOSED in the scripting model as hidden windows (observed: closing a window flipped it to visible:false). Don't list or resurrect them by default.
- **Gotchas (learned the hard way):**
  - `make new tab` / `tabs.push(...)` always opens a NEW WINDOW, ignoring the target location.
  - `window.close()` is silently ignored. `tab.close()` works, but NOT on a window's last tab (silently ignored).
  - `tabs.at(-1)` is valid JXA (last tab) — never pass an unchecked `findIndex` result into `tabs.at()`.
  - Always re-verify a tab's URL right before closing it; never test mutations on the user's real tabs without guards.
- Test quickly: `osascript -e 'tell application "Orion" to get {name, URL} of tabs of front window'`

## Conventions
- Use `run-applescript` / `@raycast/utils` `runAppleScript` for Orion calls; keep all AppleScript in `src/orion.ts`.
- Run with `npm run dev` (Raycast dev mode). Lint with `npm run lint`.
