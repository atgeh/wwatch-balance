import test from "node:test";
import assert from "node:assert/strict";

import { parseArgs } from "../src/cli.ts";
import { diffSamples, formatWei } from "../src/watch.ts";
import { getBalance, parseHexQuantity, RpcError, type FetchLike } from "../src/rpc.ts";

test("parseHexQuantity reads wei values", () => {
  assert.equal(parseHexQuantity("0x0"), 0n);
  assert.equal(parseHexQuantity("0xde0b6b3a7640000"), 1000000000000000000n);
});

test("parseHexQuantity rejects non hex input", () => {
  assert.throws(() => parseHexQuantity("0xzz"), /invalid hex quantity/);
});

test("formatWei keeps meaningful decimals", () => {
  assert.equal(formatWei(0n), "0");
  assert.equal(formatWei(1500000000000000000n), "1.5");
  assert.equal(formatWei(1n), "0.000000000000000001");
});

test("diffSamples returns null when nothing moved", () => {
  assert.equal(diffSamples({ at: 1, wei: 5n }, { at: 2, wei: 5n }), null);
});

test("diffSamples reports a signed change", () => {
  const delta = diffSamples({ at: 1000, wei: 5n }, { at: 3500, wei: 2n });
  assert.ok(delta !== null);
  assert.equal(delta.change, -3n);
  assert.equal(delta.elapsedMs, 2500);
});

test("getBalance asks for the latest block", async () => {
  const seen: unknown[][] = [];
  const fetchImpl: FetchLike = async (_url, init) => {
    seen.push(JSON.parse(init.body).params);
    return { ok: true, status: 200, json: async () => ({ result: "0x10" }) };
  };
  assert.equal(await getBalance(fetchImpl, "http://localhost:8545", "0xabc"), 16n);
  assert.deepEqual(seen[0], ["0xabc", "latest"]);
});

test("getBalance maps rpc errors to RpcError", async () => {
  const fetchImpl: FetchLike = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ error: { code: -32000, message: "header not found" } }),
  });
  await assert.rejects(
    () => getBalance(fetchImpl, "http://localhost:8545", "0xabc"),
    (error: unknown) => {
      assert.ok(error instanceof RpcError);
      assert.equal(error.code, -32000);
      return true;
    },
  );
});

test("getBalance rejects on http failure", async () => {
  const fetchImpl: FetchLike = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(() => getBalance(fetchImpl, "http://localhost:8545", "0xabc"), /http 503/);
});

test("parseArgs fills defaults", () => {
  const options = parseArgs(["0xabc"]);
  assert.equal(options.address, "0xabc");
  assert.equal(options.rpc, "http://localhost:8545");
  assert.equal(options.intervalMs, 5000);
  assert.equal(options.count, 0);
  assert.equal(options.decimals, 18);
});

test("parseArgs rejects a missing address", () => {
  assert.throws(() => parseArgs(["--rpc", "http://localhost:8545"]), /address/);
});
