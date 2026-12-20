// The registry gives every real page element we care about a short, stable id
// ("e12" for controls, "t4" for text, "f1" for frames). The model and the
// rebuilt UI only ever talk about these ids; the bridge resolves them back to
// live DOM nodes. Ids survive re-scans because they are keyed by element.

export function createRegistry() {
  const entries = new Map(); // id -> { id, kind, el, els? }
  const ids = new WeakMap(); // element -> id
  const counters = { e: 0, t: 0, f: 0 };

  return {
    /** Return the existing id for `el`, or mint one with the given prefix. */
    idFor(el, prefix = "e") {
      let id = ids.get(el);
      if (!id) {
        id = `${prefix}${++counters[prefix]}`;
        ids.set(el, id);
      }
      return id;
    },
    /** Register (or refresh) an entry for the current scan. */
    set(id, entry) {
      entries.set(id, { id, ...entry });
    },
    /** Entry for an id, or null if unknown / no longer in the document. */
    get(id) {
      const entry = entries.get(String(id ?? "").trim());
      if (!entry) return null;
      if (entry.els) return entry.els.some((e) => e.isConnected) ? entry : null;
      return entry.el?.isConnected ? entry : null;
    },
    has(id) {
      return this.get(id) !== null;
    },
    /** Forget entries that were not seen in the latest scan. */
    retain(liveIds) {
      for (const id of entries.keys()) if (!liveIds.has(id)) entries.delete(id);
    },
    ids() {
      return [...entries.keys()];
    },
  };
}
