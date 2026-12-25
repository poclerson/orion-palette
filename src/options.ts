import { orion } from "./shared/orion-apis";

const container = document.getElementById("commands")!;
const statusEl = document.getElementById("status")!;

const MOD_LABEL: Record<string, string> = { Command: "⌘", Ctrl: "⌃", MacCtrl: "⌃", Alt: "⌥", Shift: "⇧" };

function pretty(shortcut: string | undefined): string {
  if (!shortcut) return "Not set";
  // Orion/Chrome may return either "Command+Shift+K" or "⇧⌘K".
  if (!shortcut.includes("+")) return shortcut;
  return shortcut
    .split("+")
    .map((p) => MOD_LABEL[p] ?? p)
    .join("");
}

function setStatus(msg: string, err = false) {
  statusEl.textContent = msg;
  statusEl.className = `status${err ? " err" : ""}`;
}

const KEY_NAMES: Record<string, string> = {
  " ": "Space", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right",
  ",": "Comma", ".": "Period", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
  Insert: "Insert", Delete: "Delete",
};

/** Convert a keydown into the WebExtension `commands` shortcut format, or null if incomplete. */
function toShortcut(e: KeyboardEvent): string | null {
  if (["Meta", "Control", "Alt", "Shift"].includes(e.key)) return null;
  let key: string | undefined;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
  else if (/^F\d{1,2}$/.test(e.key)) key = e.key;
  else key = KEY_NAMES[e.key];
  if (!key) return null;
  const mods: string[] = [];
  if (e.metaKey) mods.push("Command");
  if (e.ctrlKey) mods.push("MacCtrl");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  if (!mods.length || (mods.length === 1 && mods[0] === "Shift")) return null;
  return [...mods, key].join("+");
}

async function render() {
  const commands = await chrome.commands.getAll();
  container.replaceChildren();
  for (const c of commands) {
    if (!c.name) continue;
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("div");
    label.textContent = c.description || c.name;
    const right = document.createElement("div");
    const btn = document.createElement("button");
    btn.className = "rec";
    btn.textContent = pretty(c.shortcut);
    const reset = document.createElement("button");
    reset.className = "link";
    reset.textContent = "Reset";
    reset.onclick = async () => {
      try {
        await orion.commands.reset(c.name!);
        setStatus("Shortcut reset to default.");
      } catch (e) {
        setStatus(`Couldn't reset: ${String(e)}`, true);
      }
      void render();
    };
    btn.onclick = () => record(btn, c.name!, c.shortcut);
    right.append(btn, reset);
    row.append(label, right);
    container.append(row);
  }
}

function record(btn: HTMLButtonElement, name: string, previous?: string) {
  btn.classList.add("recording");
  btn.textContent = "Press keys…";
  setStatus("");
  const onKey = async (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") return done(pretty(previous));
    const shortcut = toShortcut(e);
    if (!shortcut) return;
    done("Saving…");
    try {
      await orion.commands.update({ name, shortcut });
      const updated = (await chrome.commands.getAll()).find((c) => c.name === name);
      if (!updated?.shortcut) setStatus(`Orion didn't accept ${pretty(shortcut)} (it may be reserved).`, true);
      else setStatus(`Saved: ${pretty(updated.shortcut)}`);
    } catch (err) {
      setStatus(`Couldn't set ${pretty(shortcut)}: ${err instanceof Error ? err.message : String(err)}`, true);
    }
    void render();
  };
  const done = (text: string) => {
    window.removeEventListener("keydown", onKey, true);
    btn.classList.remove("recording");
    btn.textContent = text;
  };
  window.addEventListener("keydown", onKey, true);
}

void render();
