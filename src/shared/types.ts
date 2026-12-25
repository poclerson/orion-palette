export type Where = "new" | "current";

export interface TabInfo {
  id: number;
  windowId: number;
  index: number;
  title: string;
  url: string;
  favIconUrl?: string;
  pinned: boolean;
  active: boolean;
  audible: boolean;
  muted: boolean;
}

export interface LinkInfo {
  title: string;
  url: string;
  source: "bookmark" | "history";
}

export interface PaletteState {
  /** All tabs, most-recently-used first, with the context tab last. */
  tabs: TabInfo[];
  /** The tab the palette was opened from (what commands act on). */
  context?: TabInfo;
}

export type CommandId =
  | "new-tab"
  | "new-window"
  | "close-tab"
  | "reopen-closed"
  | "duplicate"
  | "pin-toggle"
  | "mute-toggle"
  | "reload"
  | "hard-reload"
  | "move-to-new-window"
  | "close-others"
  | "close-right"
  | "copy-url"
  | "copy-markdown"
  | "open-settings";

export type BgRequest =
  | { type: "getState" }
  | { type: "searchLinks"; query: string }
  | { type: "switchTab"; tabId: number; windowId: number }
  | { type: "closeTab"; tabId: number }
  | { type: "open"; url: string; where: Where; ctxTabId?: number }
  | { type: "search"; query: string; where: Where; ctxTabId?: number }
  | { type: "command"; id: CommandId; ctxTabId?: number };
