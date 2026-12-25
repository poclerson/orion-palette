import { COMMANDS, commandTitle } from "./commands";
import { fuzzyScore, hostOf, looksLikeUrl } from "./fuzzy";
import { send } from "./messaging";
import { PALETTE_CSS } from "./styles";
import type { LinkInfo, PaletteState, TabInfo, Where } from "./types";

type Section = "Open" | "Tabs" | "Commands" | "Bookmarks" | "History" | "Search";

interface Mods {
  shift: boolean;
}

interface Row {
  key: string;
  section: Section;
  title: string;
  subtitle: string;
  icon: { url?: string; letter: string; glyph?: string };
  badges: string[];
  tab?: TabInfo;
  run: (mods: Mods) => Promise<unknown> | void;
}

const LIMITS: Record<Section, number> = { Open: 1, Tabs: 50, Commands: 8, Bookmarks: 6, History: 8, Search: 1 };
const ORDER: Section[] = ["Open", "Tabs", "Commands", "Bookmarks", "History", "Search"];

export interface Palette {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
}

export function createPalette(root: ShadowRoot | HTMLElement, opts: { mode: "overlay" | "popup"; onHide: () => void }): Palette {
  const doc = root instanceof ShadowRoot ? root.ownerDocument : root.ownerDocument;
  const style = doc.createElement("style");
  style.textContent = PALETTE_CSS;

  const wrap = el("div", `op-wrap op-${opts.mode}`);
  const panel = el("div", "op-panel");
  const bar = el("div", "op-search");
  bar.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  const input = el("input", "op-input") as HTMLInputElement;
  input.placeholder = "Search tabs, commands, bookmarks, history…";
  input.spellcheck = false;
  input.autocomplete = "off";
  bar.append(input);
  const list = el("div", "op-list");
  list.setAttribute("role", "listbox");
  const footer = el("div", "op-footer");
  footer.innerHTML =
    "<span><kbd>↵</kbd> open</span><span><kbd>⇧↵</kbd> in this tab</span><span><kbd>⌘↵</kbd> search web</span><span><kbd>⌘⌫</kbd> close tab</span><span><kbd>esc</kbd> dismiss</span>";
  panel.append(bar, list, footer);
  wrap.append(panel);
  root.append(style, wrap);

  let state: PaletteState = { tabs: [] };
  let links: LinkInfo[] = [];
  let rows: Row[] = [];
  let sel = 0;
  let opened = false;
  let linkSeq = 0;
  /** True once the user moved the selection for the current query; async refreshes then keep it. */
  let userMoved = false;
  let linkTimer: ReturnType<typeof setTimeout> | undefined;

  function el(tag: string, cls?: string): HTMLElement {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  // ---------- data ----------

  async function refreshState() {
    try {
      state = await send<PaletteState>({ type: "getState" });
      build();
    } catch (e) {
      console.warn("[orion-palette]", e);
    }
  }

  function scheduleLinks(q: string) {
    clearTimeout(linkTimer);
    const seq = ++linkSeq;
    if (q.trim().length < 2) {
      links = [];
      return;
    }
    linkTimer = setTimeout(async () => {
      try {
        const res = await send<LinkInfo[]>({ type: "searchLinks", query: q.trim() });
        if (seq !== linkSeq) return;
        links = res;
        build();
      } catch (e) {
        console.warn("[orion-palette]", e);
      }
    }, 90);
  }

  // ---------- actions ----------

  const ctxId = () => state.context?.id;

  async function act(p: Promise<unknown>, keepOpen = false) {
    if (!keepOpen) hide();
    try {
      await p;
    } catch (e) {
      console.warn("[orion-palette]", e);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = doc.createElement("textarea");
      ta.value = text;
      root.append(ta);
      ta.select();
      doc.execCommand("copy");
      ta.remove();
    }
  }

  const openUrl = (url: string, where: Where) => act(send({ type: "open", url, where, ctxTabId: ctxId() }));
  const searchWeb = (query: string, where: Where) => act(send({ type: "search", query, where, ctxTabId: ctxId() }));

  // ---------- building rows ----------

  function tabRow(t: TabInfo): Row {
    const badges: string[] = [];
    if (t.id === state.context?.id) badges.push("Current");
    if (t.pinned) badges.push("Pinned");
    if (t.audible && !t.muted) badges.push("♪");
    return {
      key: `tab-${t.id}`,
      section: "Tabs",
      title: t.title,
      subtitle: hostOf(t.url) || t.url,
      icon: { url: t.favIconUrl, letter: letterOf(t.url, t.title) },
      badges,
      tab: t,
      run: () => act(send({ type: "switchTab", tabId: t.id, windowId: t.windowId })),
    };
  }

  function build() {
    const q = input.value.trim();
    const out: Row[] = [];
    const ctx = state.context;

    const url = looksLikeUrl(q);
    if (url) {
      out.push({
        key: "open-url",
        section: "Open",
        title: url,
        subtitle: "Open URL",
        icon: { letter: "↗", glyph: "↗" },
        badges: [],
        run: (m) => openUrl(url, m.shift ? "current" : "new"),
      });
    }

    // Tabs
    const scored: [number, Row][] = [];
    state.tabs.forEach((t, i) => {
      if (!q) {
        scored.push([-i, tabRow(t)]);
        return;
      }
      const s = Math.max(fuzzyScore(q, t.title), fuzzyScore(q, hostOf(t.url)) * 0.9, fuzzyScore(q, t.url) * 0.6);
      if (s > 0) scored.push([s - i * 0.05, tabRow(t)]);
    });
    pushTop(out, scored, "Tabs");

    // Commands
    const cmds: [number, Row][] = [];
    COMMANDS.forEach((c, i) => {
      const title = commandTitle(c, ctx);
      const s = q ? Math.max(fuzzyScore(q, title), fuzzyScore(q, `${title} ${c.keywords}`) * 0.7) : -i;
      if (q && s <= 0) return;
      cmds.push([
        s,
        {
          key: `cmd-${c.id}`,
          section: "Commands",
          title,
          subtitle: "",
          icon: { letter: "›", glyph: "›" },
          badges: [],
          run: () => {
            if (c.client) {
              if (!ctx) return;
              hide();
              return copy(c.id === "copy-url" ? ctx.url : `[${ctx.title}](${ctx.url})`);
            }
            return act(send({ type: "command", id: c.id, ctxTabId: ctx?.id }));
          },
        },
      ]);
    });
    if (q) pushTop(out, cmds, "Commands");

    // Bookmarks & history (deduped against open tabs and each other)
    if (q && links.length) {
      const seen = new Set(state.tabs.map((t) => t.url));
      for (const source of ["bookmark", "history"] as const) {
        const section: Section = source === "bookmark" ? "Bookmarks" : "History";
        const items: [number, Row][] = [];
        links.forEach((l, i) => {
          if (l.source !== source || seen.has(l.url)) return;
          seen.add(l.url);
          const s = Math.max(fuzzyScore(q, l.title), fuzzyScore(q, l.url) * 0.6, 1) - i * 0.01;
          items.push([
            s,
            {
              key: `${source}-${l.url}`,
              section,
              title: l.title,
              subtitle: hostOf(l.url) || l.url,
              icon: { letter: letterOf(l.url, l.title) },
              badges: [],
              run: (m) => openUrl(l.url, m.shift ? "current" : "new"),
            },
          ]);
        });
        pushTop(out, items, section);
      }
    }

    if (q) {
      out.push({
        key: "search",
        section: "Search",
        title: `Search the web for “${q}”`,
        subtitle: "",
        icon: { letter: "?", glyph: "⌕" },
        badges: [],
        run: (m) => searchWeb(q, m.shift ? "current" : "new"),
      });
    } else {
      pushTop(out, cmds, "Commands");
    }

    out.sort((a, b) => ORDER.indexOf(a.section) - ORDER.indexOf(b.section));
    const prevKey = rows[sel]?.key;
    rows = out;
    const keep = userMoved && prevKey ? rows.findIndex((r) => r.key === prevKey) : -1;
    sel = keep >= 0 ? keep : 0;
    render();
  }

  function pushTop(out: Row[], scored: [number, Row][], section: Section) {
    scored.sort((a, b) => b[0] - a[0]);
    for (const [, r] of scored.slice(0, LIMITS[section])) out.push(r);
  }

  // ---------- rendering ----------

  function render() {
    const frag = doc.createDocumentFragment();
    let section: Section | undefined;
    rows.forEach((r, i) => {
      if (r.section !== section) {
        section = r.section;
        if (section !== "Open" && section !== "Search") {
          const h = el("div", "op-section");
          h.textContent = section;
          frag.append(h);
        }
      }
      const item = el("div", `op-row${i === sel ? " op-sel" : ""}`);
      item.setAttribute("role", "option");
      item.dataset.i = String(i);
      item.append(iconEl(r));
      const text = el("div", "op-text");
      const title = el("div", "op-title");
      title.textContent = r.title;
      text.append(title);
      if (r.subtitle) {
        const sub = el("div", "op-sub");
        sub.textContent = r.subtitle;
        text.append(sub);
      }
      item.append(text);
      for (const b of r.badges) {
        const badge = el("span", "op-badge");
        badge.textContent = b;
        item.append(badge);
      }
      frag.append(item);
    });
    if (!rows.length) {
      const empty = el("div", "op-empty");
      empty.textContent = "No results";
      frag.append(empty);
    }
    list.replaceChildren(frag);
    scrollSel();
  }

  function iconEl(r: Row): HTMLElement {
    const box = el("div", "op-icon");
    if (r.icon.glyph) {
      box.classList.add("op-glyph");
      box.textContent = r.icon.glyph;
      return box;
    }
    const tile = () => {
      box.replaceChildren();
      box.classList.add("op-letter");
      box.style.setProperty("--hue", String(hue(r.subtitle || r.title)));
      box.textContent = r.icon.letter;
    };
    if (r.icon.url && /^(https?|data):/.test(r.icon.url)) {
      const img = doc.createElement("img");
      img.src = r.icon.url;
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.onerror = tile;
      box.append(img);
    } else tile();
    return box;
  }

  function setSel(i: number) {
    if (!rows.length) return;
    const n = (i + rows.length) % rows.length;
    list.querySelector(".op-sel")?.classList.remove("op-sel");
    sel = n;
    userMoved = true;
    list.querySelector(`[data-i="${n}"]`)?.classList.add("op-sel");
    scrollSel();
  }

  function scrollSel() {
    (list.querySelector(".op-sel") as HTMLElement | null)?.scrollIntoView({ block: "nearest" });
  }

  // ---------- events ----------

  input.addEventListener("input", () => {
    userMoved = false;
    scheduleLinks(input.value);
    build();
  });

  input.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "ArrowDown" || (e.ctrlKey && k === "n")) {
      e.preventDefault();
      setSel(sel + 1);
    } else if (k === "ArrowUp" || (e.ctrlKey && k === "p")) {
      e.preventDefault();
      setSel(sel - 1);
    } else if (k === "Enter") {
      e.preventDefault();
      const q = input.value.trim();
      if (e.metaKey && q) {
        void searchWeb(q, e.shiftKey ? "current" : "new");
        return;
      }
      void rows[sel]?.run({ shift: e.shiftKey });
    } else if (k === "Escape") {
      e.preventDefault();
      hide();
    } else if (k === "Backspace" && e.metaKey) {
      const tab = rows[sel]?.tab;
      if (!tab) return;
      e.preventDefault();
      state = { ...state, tabs: state.tabs.filter((t) => t.id !== tab.id) };
      void act(send({ type: "closeTab", tabId: tab.id }), true);
      build();
    }
  });

  list.addEventListener("mousemove", (e) => {
    const row = (e.target as HTMLElement).closest(".op-row") as HTMLElement | null;
    if (row && Number(row.dataset.i) !== sel) setSel(Number(row.dataset.i));
  });
  list.addEventListener("mousedown", (e) => e.preventDefault()); // keep input focus
  list.addEventListener("click", (e) => {
    const row = (e.target as HTMLElement).closest(".op-row") as HTMLElement | null;
    if (row) void rows[Number(row.dataset.i)]?.run({ shift: e.shiftKey });
  });
  wrap.addEventListener("mousedown", (e) => {
    if (e.target === wrap) hide();
  });

  // ---------- visibility ----------

  function show() {
    opened = true;
    wrap.classList.add("op-open");
    input.value = "";
    links = [];
    userMoved = false;
    rows = [];
    build(); // instant render from cached state
    input.focus();
    void refreshState();
  }

  function hide() {
    if (!opened) return;
    opened = false;
    wrap.classList.remove("op-open");
    opts.onHide();
  }

  return {
    open: show,
    close: hide,
    toggle: () => (opened ? hide() : show()),
    isOpen: () => opened,
  };
}

function letterOf(url: string, title: string): string {
  const parts = hostOf(url).split(".");
  const name = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  return (name || title || "?").charAt(0).toUpperCase();
}

function hue(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}
