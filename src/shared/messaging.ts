import type { BgRequest } from "./types";

export async function send<T = unknown>(msg: BgRequest): Promise<T> {
  const res = await chrome.runtime.sendMessage(msg);
  if (res && typeof res === "object" && "error" in res) throw new Error(String(res.error));
  return res as T;
}
