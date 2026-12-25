import { createPalette, type Palette } from "./shared/palette";

/**
 * Injected on demand into the active tab (never preloaded on pages).
 * Re-injection is idempotent: the first run builds the palette, later runs just toggle it.
 */
declare global {
  interface Window {
    __orionPalette?: Palette;
  }
}

if (!window.__orionPalette) {
  const host = document.createElement("orion-palette");
  host.style.cssText = "all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;";
  const shadow = host.attachShadow({ mode: "closed" });

  let prevFocus: Element | null = null;
  const palette = createPalette(shadow, {
    mode: "overlay",
    onHide: () => {
      host.style.pointerEvents = "none";
      host.remove();
      (prevFocus as HTMLElement | null)?.focus?.({ preventScroll: true });
    },
  });

  // Keep page shortcuts (GitHub, Gmail, …) from reacting to keys typed in the palette.
  for (const type of ["keydown", "keyup", "keypress", "input"]) {
    host.addEventListener(type, (e) => e.stopPropagation());
  }

  const open = () => {
    prevFocus = document.activeElement;
    host.style.pointerEvents = "auto";
    (document.body ?? document.documentElement).append(host);
    palette.open();
  };

  window.__orionPalette = {
    open,
    close: palette.close,
    isOpen: palette.isOpen,
    toggle: () => (palette.isOpen() ? palette.close() : open()),
  };

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "toggle") {
      window.__orionPalette?.toggle();
      sendResponse({ ok: true });
    }
  });

  // Dismiss when the page loses visibility (e.g. switching tabs).
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) palette.close();
  });
}

window.__orionPalette.toggle();
