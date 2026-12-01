import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DuckDBInstance } from "@duckdb/node-api";
import { def_fixtureRows, def_fixtureParquet } from "./vqg-fixtures.mjs";
import { def_compute, def_netTrading, def_rsi, def_ema, def_beta, def_causalPercentile, def_returns } from "../src/lib/vqg/compute.ts";
import { def_snapshot, def_readPrices, def_exportParquet, def_createBridge, def_validateOptions } from "./vqg-bridge.mjs";
import { def_validateSnapshot, def_bridgeUrl } from "../src/lib/vqg/contract.ts";
import { def_fingerprint, def_syncContent, def_matchesContent } from "../src/lib/via/synchronizer.ts";
import { def_validateReceipt, def_readReceipts } from "./via-system-receipts.mjs";

const close = (a, b, epsilon = 1e-9) => assert.ok(Math.abs(a - b) < epsilon, `${a} != ${b}`);
const ASOF = "2026-12-02T00:00:00Z";
const tempTest = (name, fn) => test(name, async () => { const root = await mkdtemp(join(tmpdir(), "vqg-test-")); try { await fn(root); } finally { await rm(root, { recursive: true, force: true }); } });

test("32-bit collisions do not produce a false NOOP; canonical key order is stable", () => {
  const a = { payload: "fixture-96727-603246239" }, b = { payload: "fixture-135153-4218606465" };
  assert.equal(def_fingerprint(a), def_fingerprint(b));
  const first = def_syncContent(undefined, "hub", a);
  const second = def_syncContent(first.binding, "hub", b);
  assert.equal(second.status, "COMMIT"); assert.equal(second.binding.revision, 2);
  assert.equal(def_matchesContent(first.binding, b), false);
  assert.equal(def_syncContent(second.binding, "hub", b).status, "NOOP");
  assert.equal(def_syncContent(second.binding, "hub", a, true).status, "CONFLICT");
  assert.equal(def_syncContent(second.binding, "other", a).status, "CONFLICT");
  const old = { templateId: "hub", revision: 1, expectedRevision: 1, fingerprint: def_fingerprint(a), docked: true };
  assert.equal(def_syncContent(old, "hub", a).status, "COMMIT");
  const sorted = def_syncContent(undefined, "hub", { a: 1, b: 2 });
  assert.equal(def_syncContent(sorted.binding, "hub", { b: 2, a: 1 }).status, "NOOP");
  assert.throws(() => def_syncContent(undefined, "hub", { value: NaN }));
});

test("net quantity/value use separate units, basis and deduction checks", () => {
  const row = def_fixtureRows(1)[0];
  assert.deepEqual(def_netTrading(row), { volume_net: 700, turnover_net: 64000 });
  assert.equal(def_netTrading({ ...row, daytrade_volume_shares: 600, daytrade_counting_basis: "BOTH_SIDES_COUNTED" }).volume_net, 700);
  assert.equal(def_netTrading({ ...row, daytrade_counting_basis: "UNKNOWN" }).volume_net, null);
  assert.equal(def_netTrading({ ...row, deduction_count: 1 }).volume_net, null);
  assert.equal(def_netTrading({ ...row, currency: "USD" }).turnover_net, null);
  assert.equal(def_netTrading({ ...row, daytrade_sell_value: null }).turnover_net, null);
  assert.equal(def_netTrading({ ...row, daytrade_buy_value: 1000000 }).turnover_net, null);
});

test("RSI Wilder seed, flat policy and SMA-seeded EMA match hand calculations", () => {
  assert.deepEqual(def_rsi([10, 11, 10, 12], 2).slice(0, 3), [null, null, 50]);
  close(def_rsi([10, 11, 10, 12], 2)[3], 100 * 1.25 / 1.5);
  assert.equal(def_rsi(Array(20).fill(100))[14], 50);
  assert.equal(def_rsi(Array.from({ length: 30 }, (_, i) => i + 1))[14], 100);
  assert.deepEqual(def_ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  assert.deepEqual(def_ema([1, 2, null, 4, 5, 6], 3), [null, null, null, null, null, 5]);
});

test("MACD linear-price oracle, TW KD 9/3/3, flat ATR/ADX/BB/MFI", () => {
  const linear = def_fixtureRows(100).map((r, i) => ({ ...r, adj_open: i + 1, adj_close: i + 1, adj_high: i + 2, adj_low: Math.max(0.1, i) }));
  const output = def_compute(linear);
  assert.equal(output[24].macd_dif, null); close(output[25].macd_dif, 7); close(output[33].macd_signal, 7); close(output[33].macd_hist, 0);
  const kd = def_compute(def_fixtureRows(20).map((r) => ({ ...r, adj_open: 10, adj_close: 10, adj_high: 10, adj_low: 0 })));
  close(kd[8].kd_k, 50 + 50 / 3); close(kd[8].kd_d, 50 + 50 / 9);
  const flat = def_compute(def_fixtureRows(100, true));
  close(flat[13].atr14, 4); close(flat[26].adx14, 0); close(flat[19].bb_upper, 100); close(flat[19].bb_lower, 100); close(flat[14].mfi14, 50);
  assert.equal(flat[99].obv, 0);
});

test("beta uses paired sample returns, while absent/unmatched benchmark stays null", () => {
  const market = [null, ...Array.from({ length: 300 }, (_, i) => (i % 7 - 3) / 1000)];
  const stock = market.map((r) => r === null ? null : r * 2);
  close(def_beta(stock, market)[300], 2);
  assert.equal(def_returns([100, null, 110])[2], null);
  assert.equal(def_compute(def_fixtureRows())[339].beta252, null);
});

test("causal rolling benchmarks and every output are invariant to future changes", () => {
  const xs = Array.from({ length: 400 }, (_, i) => i);
  assert.equal(def_causalPercentile(xs)[119], null); assert.equal(def_causalPercentile(xs)[120], 100);
  const changed = [...xs]; changed[399] = -100000;
  assert.deepEqual(def_causalPercentile(xs).slice(0, 399), def_causalPercentile(changed).slice(0, 399));
  const rows = def_fixtureRows(), amended = structuredClone(rows);
  for (let i = 300; i < amended.length; i++) for (const key of ["adj_open", "adj_high", "adj_low", "adj_close"]) amended[i][key] *= 2;
  assert.deepEqual(def_compute(rows).slice(0, 300), def_compute(amended).slice(0, 300));
});

test("missing volume is not zero-filled or silently resumed in cumulative indicators", () => {
  const rows = def_fixtureRows(160); rows[100].daytrade_volume_shares = null;
  const computed = def_compute(rows);
  assert.equal(computed[100].volume_net, null); assert.equal(computed[101].obv, null); assert.equal(computed[159].obv, null);
  assert.equal(computed[119].vwma20, null); assert.ok(computed[120].vwma20 !== null);
  assert.ok(computed.every((r) => Object.values(r).every((n) => typeof n !== "number" || Number.isFinite(n))));
});

tempTest("multiple Parquet folders deduplicate identical overlapping raw revisions without double counting", async (root) => {
  const a = join(root, "a"), b = join(root, "b"); await mkdir(a); await mkdir(b);
  await def_fixtureParquet(join(a, "price.parquet"), def_fixtureRows(40)); await def_fixtureParquet(join(b, "price.parquet"), def_fixtureRows(40));
  const snapshot = await def_snapshot({ prices: [a, b] }, { security_id: "2330", as_of: ASOF, limit: 40 });
  assert.equal(snapshot.rows.length, 40); assert.equal(snapshot.rows[39].volume_net, 700);
  assert.equal(def_validateSnapshot(snapshot, "2330"), snapshot);
  const repeated = await def_snapshot({ prices: [a, b] }, { security_id: "2330", as_of: "2027-01-01T00:00:00Z", limit: 40 });
  assert.equal(snapshot.snapshot_id, repeated.snapshot_id);
});

tempTest("point-in-time reads exclude future revisions and reject same-key content conflicts", async (root) => {
  const file = join(root, "pit.parquet"), rows = def_fixtureRows(40);
  const amendment = { ...rows[15], adj_close: rows[15].adj_close + 1, available_at: "2060-01-01T00:00:00Z", revision_seq: 1 };
  await def_fixtureParquet(file, [...rows, amendment]);
  const before = await def_readPrices({ prices: [file] }, { security_id: "2330", as_of: ASOF });
  assert.equal(before.rows[15].adj_close, rows[15].adj_close);
  const after = await def_readPrices({ prices: [file] }, { security_id: "2330", as_of: "2070-01-01T00:00:00Z" });
  assert.equal(after.rows[15].adj_close, amendment.adj_close);
  const conflict = join(root, "conflict.parquet"); await def_fixtureParquet(conflict, [...rows, { ...rows[15], adj_close: rows[15].adj_close + 0.2 }]);
  await assert.rejects(def_readPrices({ prices: [conflict] }, { security_id: "2330", as_of: ASOF }), /同一來源修訂鍵/);
});

tempTest("schema, timezone, source ambiguity, input injection and OHLC guards fail closed", async (root) => {
  const rows = def_fixtureRows(5); delete rows[0].adj_open; const file = join(root, "missing.parquet"); await def_fixtureParquet(file, rows);
  await assert.rejects(def_readPrices({ prices: [file] }, { security_id: "2330", as_of: ASOF }), /缺少必要欄位/);
  const ambiguous = join(root, "sources.parquet"); await def_fixtureParquet(ambiguous, [...def_fixtureRows(5), ...def_fixtureRows(5).map((r) => ({ ...r, source_id: "OTHER" }))]);
  await assert.rejects(def_readPrices({ prices: [ambiguous] }, { security_id: "2330", as_of: ASOF }), /多個資料來源/);
  assert.equal((await def_readPrices({ prices: [ambiguous] }, { security_id: "2330", as_of: ASOF, source_id: "OTHER" })).rows.length, 5);
  const naive = join(root, "naive.parquet"); await def_fixtureParquet(naive, def_fixtureRows(5).map((r) => ({ ...r, available_at: r.available_at.replace("Z", "") })));
  await assert.rejects(def_readPrices({ prices: [naive] }, { security_id: "2330", as_of: ASOF }), /時區/);
  assert.throws(() => def_validateOptions({ security_id: "2330' OR 1=1" }));
  assert.throws(() => def_validateOptions({ security_id: "2330", sql: "select 1" }));
  assert.throws(() => def_validateOptions({ security_id: "2330", limit: 5001 }));
});

tempTest("computed Parquet export round-trips and is idempotent", async (root) => {
  const file = join(root, "raw.parquet"); await def_fixtureParquet(file, def_fixtureRows(40));
  const snapshot = await def_snapshot({ prices: [file] }, { security_id: "2330", as_of: ASOF, limit: 40 });
  const one = await def_exportParquet(snapshot, join(root, "output")), two = await def_exportParquet(snapshot, join(root, "output"));
  assert.equal(one.status, "COMMIT"); assert.equal(two.status, "NOOP"); assert.equal(one.path, two.path);
  const shorter = await def_exportParquet({ ...snapshot, rows: snapshot.rows.slice(-10) }, join(root, "output"));
  assert.equal(shorter.status, "COMMIT"); assert.notEqual(shorter.path, one.path);
  const instance = await DuckDBInstance.create(":memory:"), c = await instance.connect();
  try { const row = (await c.runAndReadAll("SELECT count(*)::INTEGER n, min(volume_net) v FROM read_parquet($file)", { file: one.path })).getRowObjectsJson()[0]; assert.equal(row.n, 40); assert.equal(row.v, 700); }
  finally { c.closeSync(); instance.closeSync(); }
});

tempTest("HTTP bridge enforces Origin/Host/read-only access and serves the full five-system contract", async (root) => {
  const file = join(root, "raw.parquet"); await def_fixtureParquet(file, def_fixtureRows(40));
  const server = await def_createBridge({ prices: [file], port: 0 });
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ok = await fetch(`${base}/snapshot?security_id=2330&limit=20`, { headers: { Origin: "http://localhost:8080" } });
    assert.equal(ok.status, 200); assert.equal(ok.headers.get("access-control-allow-origin"), "http://localhost:8080");
    const data = await ok.json(); def_validateSnapshot(data, "2330");
    const duplicate = structuredClone(data); duplicate.rows[1].trade_date = duplicate.rows[0].trade_date; assert.throws(() => def_validateSnapshot(duplicate));
    const wrong = structuredClone(data); wrong.rows[0].volume_net = 9999; assert.throws(() => def_validateSnapshot(wrong));
    assert.throws(() => def_validateSnapshot({ ...data, owner: "VAP" })); assert.throws(() => def_validateSnapshot(data, "2317"));
    assert.equal((await fetch(`${base}/snapshot?security_id=2330`, { headers: { Origin: "https://unapproved.example" } })).status, 403);
    assert.equal((await fetch(`${base}/snapshot?security_id=2330`, { method: "POST" })).status, 405);
    assert.equal((await fetch(`${base}/snapshot?security_id=2330&limit=20&limit=30`)).status, 422);
    assert.equal((await fetch(`${base}/snapshot?security_id=9999`)).status, 404);
    const systems = await (await fetch(`${base}/systems`)).json(); assert.equal(systems.systems.length, 5); assert.equal(systems.systems.find((r) => r.owner === "VDF").state, "NOT_CONNECTED");
    assert.equal((await (await fetch(`${base}/catalog`)).json()).inputs.length, 32);
    assert.throws(() => def_bridgeUrl("http://example.com")); assert.throws(() => def_bridgeUrl("https://user:secret@example.com"));
  } finally { await new Promise((ok) => server.close(ok)); }
});

tempTest("receipts require matching owners, valid expiry and honest test scope", async (root) => {
  const now = Date.parse(ASOF), receipt = { schema: "VIA.SYSTEM.RECEIPT/1", owner: "VCGC", lamp: "GREEN", scope: "host_integration", observed_at: "2026-12-01T20:00:00Z", valid_until: "2026-12-02T04:00:00Z", revision: "fixture-receipt", checks: { passed: 2, failed: 0, not_run: 0 } };
  assert.equal(def_validateReceipt(receipt, "VCGC", now).lamp, "GREEN");
  assert.equal(def_validateReceipt({ ...receipt, scope: "fixture" }, "VCGC", now).lamp, "YELLOW");
  assert.equal(def_validateReceipt({ ...receipt, valid_until: "2026-12-01T23:00:00Z" }, "VCGC", now).state, "STALE");
  assert.throws(() => def_validateReceipt(receipt, "VDF", now));
  assert.throws(() => def_validateReceipt({ ...receipt, checks: { passed: 1, failed: 1, not_run: 0 } }, "VCGC", now));
  const file = join(root, "receipt.json"); await writeFile(file, JSON.stringify(receipt));
  const statuses = await def_readReceipts({ VCGC: file }, now); assert.equal(statuses[0].lamp, "GREEN"); assert.equal(statuses[1].state, "NOT_CONNECTED");
});
