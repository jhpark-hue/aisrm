import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(
  new URL("./verify-initial-js-size.mjs", import.meta.url),
);

const createFixture = async ({
  entryBytes,
  staticBytes,
  dynamicBytes,
}) => {
  const buildDir = await mkdtemp(path.join(tmpdir(), "initial-js-size-"));
  const assetsDir = path.join(buildDir, "assets");
  await mkdir(path.join(buildDir, ".vite"), { recursive: true });
  await mkdir(assetsDir, { recursive: true });

  const manifest = {
    "src/main.tsx": {
      file: "assets/entry.js",
      isEntry: true,
      imports: ["_static.js"],
      dynamicImports: ["src/lazy.tsx"],
    },
    "_static.js": {
      file: "assets/static.js",
    },
    "src/lazy.tsx": {
      file: "assets/lazy.js",
      isDynamicEntry: true,
    },
  };

  await Promise.all([
    writeFile(
      path.join(buildDir, ".vite/manifest.json"),
      JSON.stringify(manifest),
    ),
    writeFile(path.join(assetsDir, "entry.js"), Buffer.alloc(entryBytes)),
    writeFile(path.join(assetsDir, "static.js"), Buffer.alloc(staticBytes)),
    writeFile(path.join(assetsDir, "lazy.js"), Buffer.alloc(dynamicBytes)),
  ]);

  return buildDir;
};

const runVerifier = (buildDir, maxBytes) =>
  spawnSync(
    process.execPath,
    [scriptPath, "--build-dir", buildDir, "--max-bytes", String(maxBytes)],
    { encoding: "utf8" },
  );

test("passes at the limit by summing static imports and excluding dynamic imports", async (t) => {
  const buildDir = await createFixture({
    entryBytes: 400,
    staticBytes: 600,
    dynamicBytes: 50_000,
  });
  t.after(() => rm(buildDir, { recursive: true, force: true }));

  const result = runVerifier(buildDir, 1_000);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1\.0 KiB \/ 1\.0 KiB across 2 initial JavaScript chunk\(s\)/);
  assert.match(result.stdout, /Excluded 1 directly lazy-loaded chunk/);
  assert.doesNotMatch(result.stdout, /lazy\.js/);
});

test("fails clearly when statically imported JavaScript exceeds the limit", async (t) => {
  const buildDir = await createFixture({
    entryBytes: 700,
    staticBytes: 301,
    dynamicBytes: 1,
  });
  t.after(() => rm(buildDir, { recursive: true, force: true }));

  const result = runVerifier(buildDir, 1_000);

  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /\[initial-js\] FAILED: Initial JavaScript exceeds the 1\.0 KiB limit by 0\.0 KiB\./,
  );
  assert.match(result.stdout, /across 2 initial JavaScript chunk\(s\)/);
});