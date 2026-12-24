# orion-palette

Arc-style command palette for the [Orion](https://orionbrowser.com) browser on macOS, built as a Raycast extension.

## Goals
- Search and switch between open Orion tabs (across windows)
- Open URL / search from the palette
- Tab actions: close, duplicate, pin/unpin, move to new window, copy URL
- Search history/bookmarks (stretch)

## How it talks to Orion
- **AppleScript** (`Orion.sdef`): windows, tabs (`name`, `URL`), `current tab`, `make`, `close`, `do JavaScript`.
- **System Events menu clicks** for actions not in the dictionary (e.g. Pin Tab) — requires Accessibility permission for Raycast.
