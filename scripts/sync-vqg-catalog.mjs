/** Rebuild the VAP display projection from a reviewed, pinned VQG specification. */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { DuckDBInstance } from "@duckdb/node-api";

const PIN = "3e2c3ad2e8994f7c43724623bf50e92c0f7cc942";
const SPEC_PATH = "VeritasIntelligenceAnalytics/functional modules/VQG/specs/indicator_governance_v0102";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

async function def_main() {
  if (!process.argv[2]) throw new Error("Provide the local movies-dataset checkout at the pinned VQG revision");
  const source = resolve(process.argv[2]);
  const head = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (head !== PIN) throw new Error(`VQG source revision mismatch: ${head}`);
  const spec = resolve(source, SPEC_PATH);
  const htmlName = "VQG_Indicator_Definition_Matrix_v0102.html";
  const html = await readFile(resolve(spec, htmlName));
  const gitHtml = execFileSync("git", ["-C", source, "show", `${PIN}:${SPEC_PATH}/${htmlName}`], { maxBuffer: 2 * 1024 * 1024 });
  if (!html.equals(gitHtml)) throw new Error("VQG HTML has local modifications");
  const data = JSON.parse(html.toString().match(/<script id="vqg-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  if (data.definitions.length !== 220) throw new Error("Unexpected VQG catalog count");
  const instance = await DuckDBInstance.create(":memory:"); const connection = await instance.connect();
  try {
    const inputPath = resolve(spec, "VQG_VDF_Raw_Input_Requests_v0101.parquet");
    const reader = await connection.runAndReadAll("SELECT * FROM read_parquet($path)", { path: inputPath });
    const inputs = reader.getRowObjectsJson();
    if (inputs.length !== 32 || inputs.some((r) => r.spec_owner !== "VQG" || r.fetch_owner !== "VDF")) throw new Error("Unexpected VQG input contract");
    const hashes = {};
    for (const name of [htmlName, "VQG_VDF_Raw_Input_Requests_v0101.parquet", "VQG_Definition_Catalog_v0102.parquet"]) {
      const bytes = await readFile(resolve(spec, name));
      const committed = execFileSync("git", ["-C", source, "show", `${PIN}:${SPEC_PATH}/${name}`], { maxBuffer: 2 * 1024 * 1024 });
      if (!bytes.equals(committed)) throw new Error(`VQG source locally modified: ${name}`);
      hashes[name] = createHash("sha256").update(bytes).digest("hex");
    }
    const meta = { owner: "VQG", repository: "tonykuni/movies-dataset", revision: PIN, spec_path: SPEC_PATH, version: "VQG.PART1/0102-DRAFT", definitions: 220, refined: 44, parameters: 275, inputs: 32, hashes };
    const refined = data.definitions.filter((r) => r.source_family === "CURATED_TA_RISK_20261201").map((r) => ({ id: r.definition_id, name: r.name_zh, formula: r.formula, parameters: r.parameters_spec }));
    await mkdir(resolve(ROOT, "public/vqg"), { recursive: true });
    await writeFile(resolve(ROOT, "public/vqg/index.html"), html);
    await writeFile(resolve(ROOT, "src/lib/vqg/catalog.ts"), `/** Generated display projection. Edit VQG's pinned specification, then run catalog:sync. */\nexport const VQG_CATALOG = ${JSON.stringify(meta, null, 2)} as const;\nexport const VQG_INPUT_REQUESTS = ${JSON.stringify(inputs, null, 2)} as const;\nexport const VQG_REFINED = ${JSON.stringify(refined, null, 2)} as const;\n`);
    console.log(`VQG projection verified: ${inputs.length} input requests / ${data.definitions.length} definitions / ${PIN}`);
  } finally { connection.closeSync(); instance.closeSync(); }
}
await def_main();
