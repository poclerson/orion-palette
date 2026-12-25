import { runAppleScript } from "@raycast/utils";

/**
 * All Orion automation lives here. Orion's scripting dictionary is small:
 * windows, tabs (name, URL), `current tab`, `make`, `do JavaScript`.
 * See AGENTS.md for verified behaviours and gotchas.
 */

export interface OrionTab {
  windowId: number;
  /** 0-based index within its window at the time of listing. */
  index: number;
  title: string;
  url: string;
  isActive: boolean;
}

export interface OrionWindow {
  id: number;
  name: string;
  visible: boolean;
  tabs: OrionTab[];
}

export class OrionNotRunningError extends Error {
  constructor() {
    super("Orion is not running");
  }
}

async function runJxa<T>(script: string, args: string[] = []): Promise<T> {
  const raw = await runAppleScript(script, args, { language: "JavaScript", timeout: 15_000 });
  return JSON.parse(raw) as T;
}

const LIST_TABS = `
function run(argv) {
  const includeHidden = argv[0] === "1";
  const o = Application("Orion");
  if (!o.running()) return JSON.stringify({ running: false });
  const windows = o.windows().filter((w) => includeHidden || w.visible()).map((w) => {
    let current = -1;
    try {
      const m = Automation.getDisplayString(w.currentTab()).match(/tabs\\.at\\((\\d+)\\)/);
      if (m) current = Number(m[1]);
    } catch (e) {}
    return {
      id: w.id(),
      name: w.name(),
      visible: w.visible(),
      current,
      titles: w.tabs.name(),
      urls: w.tabs.url(),
    };
  });
  return JSON.stringify({ running: true, windows });
}
`;

interface RawWindow {
  id: number;
  name: string;
  visible: boolean;
  current: number;
  titles: string[];
  urls: string[];
}

export async function listWindows(includeHidden = false): Promise<OrionWindow[]> {
  const res = await runJxa<{ running: boolean; windows?: RawWindow[] }>(LIST_TABS, [includeHidden ? "1" : "0"]);
  if (!res.running || !res.windows) throw new OrionNotRunningError();
  return res.windows.map((w) => ({
    id: w.id,
    name: w.name,
    visible: w.visible,
    tabs: w.urls.map((url, index) => ({
      windowId: w.id,
      index,
      url: url ?? "",
      title: w.titles[index] || url || "Untitled",
      isActive: index === w.current,
    })),
  }));
}

/**
 * Shared JXA helper: resolve a tab by (windowId, index, url). Tab indexes can shift
 * between listing and acting, so the URL is re-verified; if it moved, we search the
 * window for the URL. Never returns a guessed tab.
 */
const RESOLVE_TAB = `
function resolveTab(o, windowId, index, url) {
  const w = o.windows.byId(windowId);
  if (!w.exists()) throw new Error("Window no longer exists");
  const urls = w.tabs.url();
  let i = index;
  if (!(i >= 0 && i < urls.length && urls[i] === url)) {
    i = urls.indexOf(url);
    if (i < 0) throw new Error("Tab no longer exists");
  }
  return { w, i, count: urls.length };
}
`;

const SWITCH_TAB = `
${RESOLVE_TAB}
function run(argv) {
  const o = Application("Orion");
  const { w, i } = resolveTab(o, Number(argv[0]), Number(argv[1]), argv[2]);
  w.currentTab = w.tabs.at(i);
  try { if (!w.visible()) w.visible = true; } catch (e) {}
  try { if (w.miniaturized()) w.miniaturized = false; } catch (e) {}
  try { w.index = 1; } catch (e) {}
  o.activate();
  return JSON.stringify({ ok: true });
}
`;

export async function switchToTab(tab: OrionTab): Promise<void> {
  await runJxa(SWITCH_TAB, [String(tab.windowId), String(tab.index), tab.url]);
}

const CLOSE_TAB = `
${RESOLVE_TAB}
function run(argv) {
  const o = Application("Orion");
  const { w, i, count } = resolveTab(o, Number(argv[0]), Number(argv[1]), argv[2]);
  if (count <= 1) return JSON.stringify({ ok: false, reason: "last-tab" });
  w.tabs.at(i).close();
  delay(0.2);
  return JSON.stringify({ ok: w.tabs.length < count, reason: "not-closed" });
}
`;

export async function closeTab(tab: OrionTab): Promise<void> {
  const res = await runJxa<{ ok: boolean; reason?: string }>(CLOSE_TAB, [
    String(tab.windowId),
    String(tab.index),
    tab.url,
  ]);
  if (!res.ok) {
    throw new Error(
      res.reason === "last-tab"
        ? "Orion can't close a window's last tab via scripting"
        : "Orion ignored the close request",
    );
  }
}
