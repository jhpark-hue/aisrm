import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

test("cleanup dry-run preserves fixture and apply removes only regenerable targets", () => {
  const root = mkdtempSync(path.join(tmpdir(), "cleanup-fixture-"));
  writeFileSync(path.join(root, ".cleanup-test-root"), "");
  mkdirSync(path.join(root, ".cache", "ms-playwright"), { recursive: true });
  mkdirSync(path.join(root, ".cache", "replit"), { recursive: true });
  mkdirSync(path.join(root, "uploads", "temp"), { recursive: true });
  writeFileSync(path.join(root, ".cache", "ms-playwright", "browser"), "delete");
  writeFileSync(path.join(root, ".cache", "replit", "environment"), "keep");
  writeFileSync(path.join(root, "uploads", "attachment"), "keep");
  writeFileSync(path.join(root, ".env"), "keep");
  execFileSync("bash", ["scripts/cleanup-temporary-files.sh"], {
    env: { ...process.env, CLEANUP_TEST_ROOT: root },
    stdio: "pipe",
  });
  assert.equal(existsSync(path.join(root, ".cache", "ms-playwright", "browser")), true);
  execFileSync("bash", ["scripts/cleanup-temporary-files.sh", "--apply"], {
    env: { ...process.env, CLEANUP_TEST_ROOT: root },
    stdio: "pipe",
  });
  assert.equal(existsSync(path.join(root, ".cache", "ms-playwright")), false);
  assert.equal(existsSync(path.join(root, ".cache", "replit", "environment")), true);
  assert.equal(existsSync(path.join(root, "uploads", "attachment")), true);
  assert.equal(existsSync(path.join(root, ".env")), true);
  rmSync(root, { recursive: true, force: true });
});

test("active runtime sources use canonical model path", () => {
  const files = ["server/embeddingService.ts", "server/imageProcessor.ts", "server/offlineAI.ts",
    "docker-compose.yml", "docker-compose.minimal.yml"];
  for (const file of files) {
    const source = execFileSync("cat", [file], { encoding: "utf8" });
    assert.equal(source.includes("transformersConfig") || source.includes("models/transformers"), true, file);
  }
});