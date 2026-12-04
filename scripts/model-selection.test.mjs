import test from "node:test";
import assert from "node:assert/strict";
import { MODELS, assertModelCap, chooseModel } from "./model-selection.mjs";

test("low memory or missing AVX2 selects 3B", () => {
  assert.equal(chooseModel({ ramGb: 64, avx2: false, cores: 32 }), "3b");
  assert.equal(chooseModel({ ramGb: 8, avx2: true, cores: 8 }), "3b");
});

test("capable hardware selects 7B by default", () => {
  assert.equal(chooseModel({ ramGb: 16, avx2: true, cores: 8 }), "7b");
});

test("8B requires clearly capable hardware or explicit selection", () => {
  assert.equal(chooseModel({ ramGb: 32, avx2: true, cores: 12 }), "8b");
  assert.equal(chooseModel({ ramGb: 8, avx2: false, requested: "8b" }), "8b");
});

test("every installer model is at most 8B", () => {
  for (const name of Object.keys(MODELS)) assert.ok(assertModelCap(name).parameters <= 8);
  assert.throws(() => assertModelCap("14b"), /8B cap|Unsupported/);
});