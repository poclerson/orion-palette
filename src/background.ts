import { orion } from "./shared/orion-apis";
import type { BgRequest, CommandId, LinkInfo, PaletteState, TabInfo, Where } from "./shared/types";

// ---------- Most-recently-used tab tracking ----------

let mru: number[] = [];
const ready = chrome.storage.local.get("mru").then((r) => {
  if (Array.isArray(r.mru)) mru = r.mru as number[];
});
let persistTimer: ReturnType<typeof setTimeout> | undefined;

function persist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => chrome.storage.local.set({ mru }), 1000);
}

function touch(tabId: number) {
  mru = [tabId, ...mru.filter((id) => id !== tabId)].slice(0, 1000);
  persist();
}

chrome.tabs.onActivated.addListener(({ tabId }) => touch(tabId));
chrome.tabs.onRemoved.addListener((tabId) => {
  mru = mru.filter((id) => id !== tabId);
  persist();
});
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  const [t] = await chrome.tabs.query({ active: true, windowId });
  if (t?.id != null) touch(t.id);
});

// ---------- Opening the palette ----------

const INJECTABLE = /^(https?|file):/i;

async function activeTab(): Promise<chrome.tabs.Tab | undefined> {
  const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return t;
}

async function openPalette(tab?: chrome.tabs.Tab) {
  const t = tab?.id != null ? tab : await activeTab();
  if (t?.id != null && INJECTABLE.test(t.url ?? "")) {
    // Fast path: overlay already injected in this page.
    try {
      await chrome.tabs.sendMessage(t.id, { type: "toggle" });
      return;
    } catch {
      /* not injected yet */
    }
    try {
      await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["overlay.js"] });
      return;
    } catch (e) {
      console.warn("[orion-palette] overlay injection failed, falling back to popup", e);
    }
  }
  try {
    await chrome.action.openPopup();
  } catch (e) {
    console.warn("[orion-palette] openPopup failed", e);
  }
}

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "open-palette") void openPalette(tab);
});

// ---------- Requests from the palette UI ----------

function toInfo(t: chrome.tabs.Tab): TabInfo {
  return {
    id: t.id!,
    windowId: t.windowId,
    index: t.index,
    title: t.title || t.url || "Untitled",
    url: t.url ?? t.pendingUrl ?? "",
    favIconUrl: t.favIconUrl,
    pinned: !!t.pinned,
    active: !!t.active,
    audible: !!t.audible,
    muted: !!t.mutedInfo?.muted,
  };
}

async function contextTab(sender: chrome.runtime.MessageSender, ctxTabId?: number): Promise<chrome.tabs.Tab | undefined> {
  if (ctxTabId != null) return chrome.tabs.get(ctxTabId).catch(() => undefined);
  return sender.tab ?? (await activeTab());
}

async function getState(sender: chrome.runtime.MessageSender): Promise<PaletteState> {
  await ready;
  const [all, ctx] = await Promise.all([chrome.tabs.query({}), contextTab(sender)]);
  const rank = new Map(mru.map((id, i) => [id, i]));
  const tabs = all
    .filter((t) => t.id != null)
    .map(toInfo)
    .sort((a, b) => {
      if (a.id === ctx?.id) return 1;
      if (b.id === ctx?.id) return -1;
      return (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) || a.windowId - b.windowId || a.index - b.index;
    });
  return { tabs, context: ctx ? toInfo(ctx) : undefined };
}

async function searchLinks(query: string): Promise<LinkInfo[]> {
  const [bookmarks, history] = await Promise.all([
    chrome.bookmarks.search(query).catch(() => [] as chrome.bookmarks.BookmarkTreeNode[]),
    chrome.history.search({ text: query, maxResults: 40, startTime: 0 }).catch(() => [] as chrome.history.HistoryItem[]),
  ]);
  const out: LinkInfo[] = [];
  for (const b of bookmarks) if (b.url) out.push({ title: b.title || b.url, url: b.url, source: "bookmark" });
  for (const h of history) if (h.url) out.push({ title: h.title || h.url, url: h.url, source: "history" });
  return out;
}

async function open(url: string, where: Where, ctx?: chrome.tabs.Tab) {
  if (where === "current" && ctx?.id != null) await chrome.tabs.update(ctx.id, { url });
  else await chrome.tabs.create({ url, windowId: ctx?.windowId, index: ctx ? ctx.index + 1 : undefined });
}

async function search(query: string, where: Where, ctx?: chrome.tabs.Tab) {
  try {
    if (where === "current" && ctx?.id != null) await orion.search.search({ text: query, tabId: ctx.id });
    else await orion.search.search({ text: query, disposition: "NEW_TAB" });
  } catch {
    await open(`https://kagi.com/search?q=${encodeURIComponent(query)}`, where, ctx);
  }
}

async function runCommand(id: CommandId, ctx?: chrome.tabs.Tab) {
  const tabId = ctx?.id;
  switch (id) {
    case "new-tab":
      await chrome.tabs.create({ windowId: ctx?.windowId });
      return;
    case "new-window":
      await chrome.windows.create({});
      return;
    case "reopen-closed":
      await chrome.sessions.restore();
      return;
    case "open-settings":
      await chrome.runtime.openOptionsPage();
      return;
  }
  if (tabId == null || !ctx) throw new Error("No active tab");
  switch (id) {
    case "close-tab":
      await chrome.tabs.remove(tabId);
      break;
    case "duplicate":
      await chrome.tabs.duplicate(tabId);
      break;
    case "pin-toggle":
      await chrome.tabs.update(tabId, { pinned: !ctx.pinned });
      break;
    case "mute-toggle":
      await chrome.tabs.update(tabId, { muted: !ctx.mutedInfo?.muted });
      break;
    case "reload":
      await chrome.tabs.reload(tabId);
      break;
    case "hard-reload":
      await chrome.tabs.reload(tabId, { bypassCache: true });
      break;
    case "move-to-new-window":
      await chrome.windows.create({ tabId });
      break;
    case "close-others": {
      const others = await chrome.tabs.query({ windowId: ctx.windowId, pinned: false });
      await chrome.tabs.remove(others.map((t) => t.id!).filter((id) => id !== tabId));
      break;
    }
    case "close-right": {
      const right = await chrome.tabs.query({ windowId: ctx.windowId, pinned: false });
      await chrome.tabs.remove(right.filter((t) => t.index > ctx.index).map((t) => t.id!));
      break;
    }
    default:
      throw new Error(`Unknown command ${id}`);
  }
}

async function handle(msg: BgRequest, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (msg.type) {
    case "getState":
      return getState(sender);
    case "searchLinks":
      return searchLinks(msg.query);
    case "switchTab":
      await chrome.tabs.update(msg.tabId, { active: true });
      await chrome.windows.update(msg.windowId, { focused: true });
      return { ok: true };
    case "closeTab":
      await chrome.tabs.remove(msg.tabId);
      return { ok: true };
    case "open":
      await open(msg.url, msg.where, await contextTab(sender, msg.ctxTabId));
      return { ok: true };
    case "search":
      await search(msg.query, msg.where, await contextTab(sender, msg.ctxTabId));
      return { ok: true };
    case "command":
      await runCommand(msg.id, await contextTab(sender, msg.ctxTabId));
      return { ok: true };
  }
}

chrome.runtime.onMessage.addListener((msg: BgRequest, sender, sendResponse) => {
  if (!msg || typeof msg !== "object" || !("type" in msg) || msg.type === ("toggle" as never)) return false;
  handle(msg, sender).then(sendResponse, (e) => sendResponse({ error: e instanceof Error ? e.message : String(e) }));
  return true;
});
