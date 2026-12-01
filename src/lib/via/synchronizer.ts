/** VAP transport synchronization. The short hash is a label, never an equality proof. */
export const SYNC_PROTOCOL = "VAP.SYNC/2-CANONICAL";

export type ContentBinding<T extends string = string> = {
  templateId: T;
  revision: number;
  expectedRevision: number;
  fingerprint: string;
  docked: boolean;
  contentCanonical?: string;
  syncProtocol?: string;
};

export function def_canonicalize(value: unknown): string {
  if (typeof value === "number" && !Number.isFinite(value)) throw new Error("同步內容含非有限數值");
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(def_canonicalize).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj).sort().map((key) => `${JSON.stringify(key)}:${def_canonicalize(obj[key])}`).join(",")}}`;
}

export function def_fingerprint(value: unknown): string {
  const text = def_canonicalize(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function def_matchesContent(binding: ContentBinding | undefined, content: unknown): boolean {
  return Boolean(binding?.docked && binding.syncProtocol === SYNC_PROTOCOL && binding.contentCanonical === def_canonicalize(content));
}

export function def_syncContent<T extends string>(binding: ContentBinding<T> | undefined, id: T, content: unknown, forceConflict = false) {
  const current: ContentBinding<T> = binding ?? { templateId: id, revision: 0, expectedRevision: 0, fingerprint: "", docked: false };
  const expected = forceConflict ? Math.max(0, current.revision - 1) : current.expectedRevision;
  if (current.templateId !== id || (current.docked && expected !== current.revision)) {
    return { binding: { ...current, expectedRevision: expected }, status: "CONFLICT" as const, note: `前置版 ${expected} ≠ 現版 ${current.revision}，或模板不符。未寫入。`, changed: expected !== current.expectedRevision };
  }
  const canonical = def_canonicalize(content);
  if (current.docked && current.syncProtocol === SYNC_PROTOCOL && current.contentCanonical === canonical) {
    return { binding: current, status: "NOOP" as const, note: `完整內容相同。版 ${current.revision} 不增加。`, changed: false };
  }
  const revision = current.revision + 1;
  return {
    binding: { templateId: id, revision, expectedRevision: revision, fingerprint: def_fingerprint(content), contentCanonical: canonical, syncProtocol: SYNC_PROTOCOL, docked: true },
    status: "COMMIT" as const,
    note: `寫入版 ${revision}。已按完整內容比對。`,
    changed: true,
  };
}
