# orion-palette

Arc-style command palette for the [Orion](https://orionbrowser.com) browser on macOS — a lean MV3 WebExtension that runs on Orion's native WebKit extension layer.

- Search open tabs across windows (most-recently-used first), switch with ↵
- Commands: new tab/window, close, reopen closed, duplicate, pin/unpin, mute, reload, move to new window, close others/right, copy URL / Markdown link
- Bookmarks + history results, open-URL detection, web search fallback (⌘↵)
- Rebindable shortcut from the extension's settings page (`commands.update`)

## Design
- **Zero per-page cost**: nothing is injected until you press the shortcut. The overlay (`overlay.js`, ~13 KB) is injected on demand into the active tab, rendered in a closed shadow DOM.
- **Fallback**: pages where injection isn't allowed (`orion://` pages, new tab page) get the same palette as the toolbar popup.
- MRU order is tracked in the background worker from `tabs.onActivated`.

## Develop
```sh
npm install
npm run build      # → dist/
npm run watch      # rebuild on change
npm run typecheck && npm test
npm run package    # → orion-palette.zip
```
UI harness (mocked extension APIs): `npm run build && cp dist/overlay.js test/` then open `test/harness.html`.

## Install in Orion
Tools → Extensions → Install from Disk → select the `dist/` folder (or `orion-palette.zip`).
If Orion refuses, enable *Settings → Advanced → Allow installation of 3rd party Chrome extensions*.

## Shortcut
Default is ⌘T. Orion's own *New Tab* menu item also uses ⌘T and may win; free it in
System Settings → Keyboard → Keyboard Shortcuts → App Shortcuts (Orion → `New Tab` → another key), or pick another key in the extension's settings page.
