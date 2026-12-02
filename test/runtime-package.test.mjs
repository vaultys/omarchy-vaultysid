import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import { checkRuntime, limits } from "../scripts/check-runtime-size.mjs";

test("complete release runtime fits the marketplace scan budgets", async () => {
  const result = await checkRuntime(fileURLToPath(new URL("../dist", import.meta.url)));
  assert.ok(result.largest.size <= limits.file);
});

test("broker runs from the installed layout without a dependency checkout", async t => {
  const directory = await mkdtemp(join(tmpdir(), "vaultys-runtime-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await cp(new URL("../dist/chunks", import.meta.url), join(directory, "chunks"), { recursive: true });
  await cp(new URL("../dist/broker.mjs", import.meta.url), join(directory, "broker.mjs"));
  const { canonicalDid, createBroker } = await import(pathToFileURL(join(directory, "broker.mjs")));
  assert.equal(canonicalDid("a".repeat(40)), "did:vaultys:" + "a".repeat(40));
  assert.equal(typeof createBroker, "function");
});

test("size guard rejects a new indivisible oversized bundle", async t => {
  const directory = await mkdtemp(join(tmpdir(), "vaultys-size-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, "oversized.mjs"), Buffer.alloc(limits.file + 1, 32));
  await assert.rejects(checkRuntime(directory), /oversized.mjs.*exceeds/);
});
