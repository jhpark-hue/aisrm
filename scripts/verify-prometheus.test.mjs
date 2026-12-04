import assert from "node:assert/strict";
import { chmod, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./verify-prometheus.sh", import.meta.url));
const fixturesPath = fileURLToPath(
  new URL("./fixtures/prometheus", import.meta.url),
);
const bashPath = spawnSync("which", ["bash"], { encoding: "utf8" }).stdout.trim();

const runVerifier = (monitoringDir, env = {}) =>
  spawnSync(bashPath, [scriptPath], {
    encoding: "utf8",
    env: {
      ...process.env,
      PROMETHEUS_MONITORING_DIR: monitoringDir,
      ...env,
    },
  });

const createMonitoringFixture = async (tempDir) => {
  const monitoringDir = path.join(tempDir, "monitoring");
  await mkdir(path.join(monitoringDir, "alerts"), { recursive: true });
  await Promise.all([
    writeFile(path.join(monitoringDir, "prometheus.yml"), "rule_files: []\n"),
    writeFile(path.join(monitoringDir, "alerts", "rules.yml"), "groups: []\n"),
  ]);
  return monitoringDir;
};

for (const fixture of ["invalid-yaml", "invalid-promql"]) {
  test(`rejects the ${fixture} fixture`, () => {
    const result = runVerifier(path.join(fixturesPath, fixture));

    assert.notEqual(
      result.status,
      0,
      `expected validation to fail\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  });
}

test("explains when the Docker command is unavailable", async (t) => {
  const tempDir = await mkdtemp(path.join(tmpdir(), "prometheus-no-docker-"));
  t.after(() => rm(tempDir, { recursive: true, force: true }));
  const monitoringDir = await createMonitoringFixture(tempDir);

  const result = runVerifier(monitoringDir, { PATH: tempDir });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /validation tool could not be started/i);
  assert.match(result.stderr, /Docker command was not found/i);
  assert.match(result.stderr, /available on PATH/i);
});

test("distinguishes Docker execution failure from invalid rules", async (t) => {
  const tempDir = await mkdtemp(path.join(tmpdir(), "prometheus-docker-failure-"));
  t.after(() => rm(tempDir, { recursive: true, force: true }));
  const monitoringDir = await createMonitoringFixture(tempDir);
  const binDir = path.join(tempDir, "bin");
  await mkdir(binDir);
  await writeFile(
    path.join(binDir, "docker"),
    "#!/usr/bin/env bash\necho 'Cannot connect to the Docker daemon' >&2\nexit 125\n",
  );
  await chmod(path.join(binDir, "docker"), 0o755);

  const result = runVerifier(monitoringDir, {
    PATH: `${binDir}:${process.env.PATH}`,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Cannot connect to the Docker daemon/);
  assert.match(result.stderr, /validation tool execution failed/i);
  assert.match(result.stderr, /checking Prometheus configuration/i);
  assert.match(result.stderr, /exited with status 125/i);
  assert.match(result.stderr, /confirm the daemon/i);
});

test("rejects a monitoring directory with no alert rule files", () => {
  const result = runVerifier(path.join(fixturesPath, "no-alert-rules"));

  assert.notEqual(
    result.status,
    0,
    `expected validation to fail\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
  assert.match(
    result.stderr,
    /No Prometheus alert rule files found in infra\/monitoring\/alerts\./,
  );
});

test("checks both .yml and .yaml alert rule files", async (t) => {
  const tempDir = await mkdtemp(path.join(tmpdir(), "prometheus-verifier-"));
  t.after(() => rm(tempDir, { recursive: true, force: true }));

  const monitoringDir = path.join(tempDir, "monitoring");
  const binDir = path.join(tempDir, "bin");
  const callsFile = path.join(tempDir, "docker-calls");
  await Promise.all([
    mkdir(path.join(monitoringDir, "alerts"), { recursive: true }),
    mkdir(binDir, { recursive: true }),
  ]);
  await Promise.all([
    writeFile(path.join(monitoringDir, "prometheus.yml"), "rule_files: []\n"),
    writeFile(path.join(monitoringDir, "alerts", "first.yml"), "groups: []\n"),
    writeFile(path.join(monitoringDir, "alerts", "second.yaml"), "groups: []\n"),
    writeFile(
      path.join(binDir, "docker"),
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "$DOCKER_CALLS_FILE"\n`,
    ),
  ]);
  await chmod(path.join(binDir, "docker"), 0o755);

  const result = runVerifier(monitoringDir, {
    DOCKER_CALLS_FILE: callsFile,
    PATH: `${binDir}:${process.env.PATH}`,
  });

  assert.equal(result.status, 0, result.stderr);
  const calls = await readFile(callsFile, "utf8");
  assert.match(calls, /check rules .*\/alerts\/first\.yml/);
  assert.match(calls, /check rules .*\/alerts\/second\.yaml/);
});