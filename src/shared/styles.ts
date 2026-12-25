export const PALETTE_CSS = /* css */ `
:host { all: initial; }
.op-wrap {
  --bg: rgba(252, 252, 253, 0.86);
  --fg: #1d1d1f;
  --muted: rgba(60, 60, 67, 0.6);
  --line: rgba(0, 0, 0, 0.08);
  --sel: rgba(0, 0, 0, 0.065);
  --accent: #5b46dc;
  --badge: rgba(0, 0, 0, 0.06);
  font: 14px/1.35 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif;
  color: var(--fg);
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
}
@media (prefers-color-scheme: dark) {
  .op-wrap {
    --bg: rgba(36, 36, 40, 0.84);
    --fg: #f5f5f7;
    --muted: rgba(235, 235, 245, 0.55);
    --line: rgba(255, 255, 255, 0.09);
    --sel: rgba(255, 255, 255, 0.09);
    --accent: #8f7dff;
    --badge: rgba(255, 255, 255, 0.1);
  }
}
.op-wrap *, .op-wrap *::before, .op-wrap *::after { box-sizing: border-box; }

/* Overlay mode: centered floating panel over the page */
.op-overlay {
  position: fixed; inset: 0; z-index: 2147483647;
  display: none; justify-content: center; align-items: flex-start;
  padding-top: 16vh;
  background: rgba(0, 0, 0, 0.12);
}
.op-overlay.op-open { display: flex; animation: op-fade 90ms ease-out; }
.op-overlay .op-panel {
  width: min(680px, 92vw);
  max-height: min(560px, 72vh);
  border-radius: 14px;
  border: 1px solid var(--line);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.28), 0 2px 8px rgba(0, 0, 0, 0.12);
  -webkit-backdrop-filter: blur(28px) saturate(1.8);
  backdrop-filter: blur(28px) saturate(1.8);
  animation: op-pop 110ms cubic-bezier(0.2, 0.9, 0.3, 1.2);
}

/* Popup mode: fills the toolbar popup */
.op-popup { display: none; }
.op-popup.op-open { display: block; }
.op-popup .op-panel { width: 640px; height: 480px; border-radius: 0; }

.op-panel {
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--bg);
}
.op-search {
  display: flex; align-items: center; gap: 10px;
  padding: 0 16px; height: 54px; flex: none;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
}
.op-input {
  all: unset; flex: 1; height: 100%;
  font: 17px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
  color: var(--fg); caret-color: var(--accent);
}
.op-input::placeholder { color: var(--muted); }
.op-list { flex: 1; overflow-y: auto; padding: 6px; overscroll-behavior: contain; }
.op-section {
  padding: 10px 10px 4px; font-size: 11px; font-weight: 600;
  letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted);
}
.op-row {
  display: flex; align-items: center; gap: 10px;
  height: 42px; padding: 0 10px; border-radius: 8px; cursor: default;
}
.op-row.op-sel { background: var(--sel); }
.op-row.op-sel .op-icon.op-glyph { color: var(--accent); }
.op-icon {
  flex: none; width: 20px; height: 20px; border-radius: 5px;
  display: grid; place-items: center; overflow: hidden;
}
.op-icon img { width: 16px; height: 16px; object-fit: contain; }
.op-letter {
  font-size: 11px; font-weight: 700; color: #fff;
  background: hsl(var(--hue, 250) 55% 52%);
}
.op-glyph { font-size: 16px; color: var(--muted); }
.op-text { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 8px; }
.op-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; }
.op-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--muted); font-size: 12.5px; flex: 1 1 0; min-width: 60px; }
.op-badge {
  flex: none; font-size: 11px; padding: 2px 7px; border-radius: 999px;
  background: var(--badge); color: var(--muted);
}
.op-empty { padding: 28px; text-align: center; color: var(--muted); }
.op-footer {
  flex: none; display: flex; gap: 14px; padding: 8px 14px;
  border-top: 1px solid var(--line); font-size: 11.5px; color: var(--muted);
  white-space: nowrap; overflow: hidden;
}
.op-footer kbd {
  font: inherit; padding: 0 4px; border-radius: 4px; background: var(--badge);
}
@keyframes op-fade { from { opacity: 0; } }
@keyframes op-pop { from { opacity: 0; transform: scale(0.98) translateY(-4px); } }
`;
