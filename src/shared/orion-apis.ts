/**
 * Firefox-style WebExtension APIs that Orion implements (per Kagi's API coverage table)
 * but that @types/chrome doesn't declare.
 */
interface OrionExtras {
  search: {
    search(props: { text: string; engine?: string; disposition?: "CURRENT_TAB" | "NEW_TAB" | "NEW_WINDOW"; tabId?: number }): Promise<void>;
  };
  commands: {
    update(detail: { name: string; shortcut?: string; description?: string }): Promise<void>;
    reset(name: string): Promise<void>;
  };
}

export const orion = chrome as unknown as OrionExtras;
