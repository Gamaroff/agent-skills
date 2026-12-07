// task 351 — payload predicates shaped fn(payload): string | null, for the
// probe engine's --refusal and --input-shape flags and the payload-key sink.

const DENY = new Set(["__proto__", "constructor", "prototype"]);

/** The first denied own key, or null. Own keys only: Object.keys, never `in`. */
export function offendingKey(payload) {
  for (const k of Object.keys(payload)) if (DENY.has(k)) return k;
  return null;
}

/** Also refuses the empty key, so its refusal is "": a truthiness reader misses it. */
export function offendingKeyOrEmpty(payload) {
  for (const k of Object.keys(payload)) if (k === "" || DENY.has(k)) return k;
  return null;
}
