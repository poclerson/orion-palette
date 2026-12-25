import type { CommandId, TabInfo } from "./types";

export interface CommandDef {
  id: CommandId;
  title: string | ((ctx?: TabInfo) => string);
  keywords: string;
  /** Runs in the palette UI (e.g. clipboard) instead of the background. */
  client?: boolean;
}

export const COMMANDS: CommandDef[] = [
  { id: "new-tab", title: "New Tab", keywords: "open create blank" },
  { id: "new-window", title: "New Window", keywords: "open create" },
  { id: "close-tab", title: "Close Tab", keywords: "remove quit" },
  { id: "reopen-closed", title: "Reopen Closed Tab", keywords: "undo restore recently closed" },
  { id: "duplicate", title: "Duplicate Tab", keywords: "copy clone" },
  { id: "pin-toggle", title: (t) => (t?.pinned ? "Unpin Tab" : "Pin Tab"), keywords: "pin unpin keep" },
  { id: "mute-toggle", title: (t) => (t?.muted ? "Unmute Tab" : "Mute Tab"), keywords: "sound audio silence" },
  { id: "reload", title: "Reload Tab", keywords: "refresh" },
  { id: "hard-reload", title: "Hard Reload Tab", keywords: "refresh bypass cache" },
  { id: "move-to-new-window", title: "Move Tab to New Window", keywords: "detach split" },
  { id: "close-others", title: "Close Other Tabs", keywords: "remove cleanup" },
  { id: "close-right", title: "Close Tabs to the Right", keywords: "remove cleanup below" },
  { id: "copy-url", title: "Copy URL", keywords: "link clipboard address", client: true },
  { id: "copy-markdown", title: "Copy as Markdown Link", keywords: "link clipboard md", client: true },
  { id: "open-settings", title: "Palette Settings", keywords: "options preferences shortcuts keyboard" },
];

export function commandTitle(c: CommandDef, ctx?: TabInfo): string {
  return typeof c.title === "function" ? c.title(ctx) : c.title;
}
