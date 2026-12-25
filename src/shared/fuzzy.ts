const BOUNDARY = /[\s\-_/.:|—()[\]#?&=]/;

/**
 * Score how well `query` matches `text`. Returns -1 for no match.
 * Every whitespace-separated token must match (substring preferred, then subsequence).
 */
export function fuzzyScore(query: string, text: string): number {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;
  const t = text.toLowerCase();
  let total = 0;
  for (const tok of tokens) {
    const i = t.indexOf(tok);
    if (i >= 0) {
      const boundary = i === 0 || BOUNDARY.test(t[i - 1]);
      total += 100 + tok.length * 4 + (boundary ? 40 : 0) - Math.min(i, 60) * 0.5;
      continue;
    }
    // Subsequence fallback, rewarding consecutive and word-start characters.
    let from = 0;
    let run = 0;
    let s = 0;
    for (const ch of tok) {
      const j = t.indexOf(ch, from);
      if (j < 0) return -1;
      // The first character must start a word, otherwise matches are mostly noise.
      if (from === 0 && s === 0 && !(j === 0 || BOUNDARY.test(t[j - 1]))) return -1;
      run = j === from ? run + 1 : 0;
      s += 1 + run * 3 + (j === 0 || BOUNDARY.test(t[j - 1]) ? 4 : 0);
      from = j + 1;
    }
    // Reject very scattered matches (mostly noise).
    if (s < tok.length * 2) return -1;
    total += s;
  }
  return total;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function looksLikeUrl(q: string): string | null {
  const s = q.trim();
  if (!s || /\s/.test(s)) return null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^(about|orion|file):/i.test(s)) return s;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(s)) return `http://${s}`;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(s) && /\.[a-z]{2,}(:\d+)?(\/|$)/i.test(s)) return `https://${s}`;
  return null;
}
