/** Synthetic, reproducible inputs for tests only. Never fetches market data. */
import { DuckDBInstance } from "@duckdb/node-api";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function def_fixtureRows(count = 340, flat = false) {
  const rows = []; const date = new Date("2024-01-02T00:00:00Z");
  while (rows.length < count) {
    const day = date.toISOString().slice(0, 10);
    if (![0, 6].includes(date.getUTCDay())) {
      const i = rows.length, c = flat ? 100 : 100 + i / 10 + Math.sin(i / 5) * 2;
      rows.push({ security_id: "2330", trade_date: day, adj_open: c, adj_high: c + 2, adj_low: c - 2, adj_close: c, volume_shares: 1000, turnover_value: 100000, daytrade_volume_shares: 300, daytrade_buy_value: 35000, daytrade_sell_value: 37000, volume_unit: "SHARE", currency: "TWD", daytrade_counting_basis: "PAIRED_SINGLE_SIDE", daytrade_value_basis: "BUY_SELL_SIDES", deduction_count: 0, source_id: "VQG_SYNTHETIC_FIXTURE", available_at: `${day}T09:00:00Z`, revision_seq: 0, price_basis_id: "FIXTURE_ADJUSTED_V1", benchmark_adj_close: null, benchmark_id: null, benchmark_basis_id: null });
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return rows;
}
export async function def_fixtureParquet(path, rows = def_fixtureRows()) {
  const instance = await DuckDBInstance.create(":memory:"); const connection = await instance.connect();
  try {
    const keys = Object.keys(rows[0]);
    const text = new Set(["security_id", "trade_date", "volume_unit", "currency", "daytrade_counting_basis", "daytrade_value_basis", "source_id", "available_at", "price_basis_id", "benchmark_id", "benchmark_basis_id"]);
    const columns = keys.map((key) => `CAST(json_extract_string(value, '$.${key}') AS ${text.has(key) ? "VARCHAR" : "DOUBLE"}) AS "${key}"`).join(", ");
    await connection.run(`CREATE TEMP TABLE fixture AS SELECT ${columns} FROM json_each($rows)`, { rows: JSON.stringify(rows) });
    await connection.run(`COPY fixture TO '${resolve(path).replaceAll("'", "''")}' (FORMAT PARQUET)`);
  } finally { connection.closeSync(); instance.closeSync(); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error("Provide a temporary Parquet fixture output path");
  await def_fixtureParquet(process.argv[2]); console.log("Synthetic fixture created (not market data)");
}
