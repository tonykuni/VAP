/** Read each manager's own receipt; never manufacture another system's green light. */
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

export const RECEIPT_SCHEMA = "VIA.SYSTEM.RECEIPT/1";
export const RECEIPT_OWNERS = ["VCGC", "VDF", "VRN"];
export const RECEIPT_MAX_BYTES = 65536;

export function def_validateReceipt(receipt, owner, now = Date.now()) {
  if (!receipt || receipt.schema !== RECEIPT_SCHEMA || receipt.owner !== owner || !["GREEN", "YELLOW", "RED", "GRAY"].includes(receipt.lamp) || !["fixture", "host_integration", "production"].includes(receipt.scope)) throw new Error("RECEIPT_SCHEMA_OR_OWNER");
  const observed = Date.parse(receipt.observed_at), valid = Date.parse(receipt.valid_until);
  if (!Number.isFinite(observed) || !Number.isFinite(valid) || observed > now || valid < observed) throw new Error("RECEIPT_TIME");
  const checks = receipt.checks;
  if (!checks || [checks.passed, checks.failed, checks.not_run].some((n) => !Number.isInteger(n) || n < 0)) throw new Error("RECEIPT_COUNTS");
  if (receipt.lamp === "GREEN" && (checks.failed || checks.not_run)) throw new Error("RECEIPT_GREEN_CONTRADICTION");
  if (typeof receipt.revision !== "string" || receipt.revision.length > 128) throw new Error("RECEIPT_REVISION");
  return { owner, lamp: valid < now ? "GRAY" : receipt.scope === "fixture" && receipt.lamp === "GREEN" ? "YELLOW" : receipt.lamp, state: valid < now ? "STALE" : receipt.scope === "fixture" ? "FIXTURE_ONLY" : "MANAGER_REPORTED", scope: receipt.scope, observed_at: receipt.observed_at, valid_until: receipt.valid_until, revision: receipt.revision, checks };
}

export async function def_readReceipts(paths = {}, now = Date.now()) {
  return Promise.all(RECEIPT_OWNERS.map(async (owner) => {
    if (!paths[owner]) return { owner, lamp: "GRAY", state: "NOT_CONNECTED" };
    try {
      const bytes = await readFile(paths[owner]); if (bytes.length > RECEIPT_MAX_BYTES) throw new Error("RECEIPT_SIZE");
      return { ...def_validateReceipt(JSON.parse(bytes.toString()), owner, now), receipt_sha256: createHash("sha256").update(bytes).digest("hex") };
    } catch { return { owner, lamp: "GRAY", state: "UNVERIFIED_RECEIPT", reason: "收據缺漏、格式／歸屬不符或內容矛盾；未推定成功" }; }
  }));
}
