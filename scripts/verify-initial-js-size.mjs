import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const getArgument = (name) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};

const BUILD_DIR = path.resolve(
  getArgument("--build-dir") ?? "dist/public",
);
const MANIFEST_PATH = path.join(BUILD_DIR, ".vite/manifest.json");
const maxBytesArgument = getArgument("--max-bytes");
const MAX_INITIAL_JS_BYTES = maxBytesArgument
  ? Number.parseInt(maxBytesArgument, 10)
  : 300 * 1024;

if (
  maxBytesArgument &&
  (!Number.isSafeInteger(MAX_INITIAL_JS_BYTES) || MAX_INITIAL_JS_BYTES < 0)
) {
  console.error(
    `[initial-js] --max-bytes must be a non-negative integer, received "${maxBytesArgument}".`,
  );
  process.exit(1);
}
const MAX_INITIAL_CSS_BYTES = 120 * 1024;

const formatKiB = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`;

const manifest = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
const entries = Object.entries(manifest).filter(
  ([, chunk]) => chunk.isEntry && chunk.file.endsWith(".js"),
);

if (entries.length !== 1) {
  console.error(
    `[initial-js] Expected exactly one JavaScript entry in ${MANIFEST_PATH}, found ${entries.length}.`,
  );
  process.exit(1);
}

const initialChunkKeys = new Set();
const visitStaticImports = (key) => {
  if (initialChunkKeys.has(key)) return;

  const chunk = manifest[key];
  if (!chunk) {
    throw new Error(`Manifest import "${key}" was not found.`);
  }

  initialChunkKeys.add(key);
  for (const importedKey of chunk.imports ?? []) {
    visitStaticImports(importedKey);
  }
};

const [entryKey, entryChunk] = entries[0];
visitStaticImports(entryKey);

const initialJsFiles = [
  ...new Set(
    [...initialChunkKeys]
      .map((key) => manifest[key].file)
      .filter((file) => file.endsWith(".js")),
  ),
];
const jsSizes = await Promise.all(
  initialJsFiles.map(async (file) => ({
    file,
    bytes: (await stat(path.join(BUILD_DIR, file))).size,
  })),
);
const totalJsBytes = jsSizes.reduce((sum, file) => sum + file.bytes, 0);
const initialCssFiles = [
  ...new Set(
    [...initialChunkKeys].flatMap((key) => manifest[key].css ?? []),
  ),
];
const cssSizes = await Promise.all(
  initialCssFiles.map(async (file) => ({
    file,
    bytes: (await stat(path.join(BUILD_DIR, file))).size,
  })),
);
const totalCssBytes = cssSizes.reduce((sum, file) => sum + file.bytes, 0);
const lazyRouteChunks = new Set(entryChunk.dynamicImports ?? []);
const lazyCssFiles = new Set(
  Object.values(manifest).flatMap((chunk) => chunk.css ?? []),
);
for (const file of initialCssFiles) {
  lazyCssFiles.delete(file);
}

console.log(
  `[initial-js] ${formatKiB(totalJsBytes)} / ${formatKiB(MAX_INITIAL_JS_BYTES)} across ${jsSizes.length} initial JavaScript chunk(s).`,
);
for (const { file, bytes } of jsSizes.sort((a, b) => b.bytes - a.bytes)) {
  console.log(`[initial-js]   ${formatKiB(bytes).padStart(10)}  ${file}`);
}
console.log(
  `[initial-js] Excluded ${lazyRouteChunks.size} directly lazy-loaded chunk(s) from the initial budget.`,
);

console.log(
  `[initial-css] ${formatKiB(totalCssBytes)} / ${formatKiB(MAX_INITIAL_CSS_BYTES)} across ${cssSizes.length} initial CSS file(s).`,
);
for (const { file, bytes } of cssSizes.sort((a, b) => b.bytes - a.bytes)) {
  console.log(`[initial-css]  ${formatKiB(bytes).padStart(10)}  ${file}`);
}
console.log(
  `[initial-css] Excluded ${lazyCssFiles.size} lazy-route-only CSS file(s) from the initial budget.`,
);

let failed = false;

if (totalJsBytes > MAX_INITIAL_JS_BYTES) {
  console.error(
    `[initial-js] FAILED: Initial JavaScript exceeds the ${formatKiB(MAX_INITIAL_JS_BYTES)} limit by ${formatKiB(totalJsBytes - MAX_INITIAL_JS_BYTES)}.`,
  );
  console.error(
    "[initial-js] Move route-only dependencies behind dynamic import() or deliberately update the budget with a reviewed justification.",
  );
  failed = true;
}

if (totalCssBytes > MAX_INITIAL_CSS_BYTES) {
  console.error(
    `[initial-css] FAILED: Initial CSS exceeds the ${formatKiB(MAX_INITIAL_CSS_BYTES)} limit by ${formatKiB(totalCssBytes - MAX_INITIAL_CSS_BYTES)}.`,
  );
  console.error(
    "[initial-css] Keep route-only styles behind lazy-loaded routes or deliberately update the budget with a reviewed justification.",
  );
  failed = true;
}

if (failed) {
  process.exit(1);
}
