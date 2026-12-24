# orion-palette — agent notes

Raycast extension (TypeScript + React, `@raycast/api`) providing a command palette for Orion on macOS.

## Orion scripting facts (verified)
- Scriptable app: `tell application "Orion"`; dictionary at `/Applications/Orion.app/Contents/Resources/Orion.sdef`.
- Exposes: `tab` class with `name`, `URL`; window `current tab`; commands `make`, `do JavaScript` (+ standard suite: `close`, windows).
- No `pinned` property — pin/unpin and other UI actions must go through System Events menu items (Accessibility permission).
- Test quickly: `osascript -e 'tell application "Orion" to get {name, URL} of tabs of front window'`

## Conventions
- Use `run-applescript` / `@raycast/utils` `runAppleScript` for Orion calls; keep all AppleScript in `src/orion.ts`.
- Run with `npm run dev` (Raycast dev mode). Lint with `npm run lint`.
