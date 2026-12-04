import test from "node:test";
import assert from "node:assert/strict";
import { env } from "@xenova/transformers";
import { configureTransformersRuntime, runtimePipelineOptions } from "../server/transformersConfig.ts";

test("runtime model downloads are disabled by default", () => {
  delete process.env.ALLOW_RUNTIME_MODEL_DOWNLOADS;
  configureTransformersRuntime();
  assert.equal(env.allowRemoteModels, false);
  assert.equal(runtimePipelineOptions().local_files_only, true);
});

test("runtime model downloads require explicit opt-in", () => {
  process.env.ALLOW_RUNTIME_MODEL_DOWNLOADS = "true";
  configureTransformersRuntime();
  assert.equal(env.allowRemoteModels, true);
  assert.equal(runtimePipelineOptions().local_files_only, false);
  delete process.env.ALLOW_RUNTIME_MODEL_DOWNLOADS;
});