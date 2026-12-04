import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const requiredFiles = [
  "docker-compose.yml",
  "docker-compose.minimal.yml",
  "docs/AI기반_오류접수시스템_제품소개서.html",
  "docs/guides/개발가이드.md",
  "docs/guides/디자인수정가이드.md",
  "docs/guides/design-system-baseline.md",
  "infra/nginx/nginx.conf",
  "infra/postgres/postgres-tuning.conf",
  "infra/monitoring/prometheus.yml",
  "infra/monitoring/loki-config.yaml",
  "infra/monitoring/promtail-config.yaml",
  "tests/load/docker-compose.test.yml",
  "tests/load/run-tests.sh",
];

const errors = [];

const runtimeFiles = [
  "docker-compose.yml",
  "docker-compose.minimal.yml",
  "infra/nginx/nginx.conf",
  "scripts/prepare-offline.sh",
  "scripts/load-offline.sh",
  "scripts/verify-images.sh",
  "server/embeddingService.ts",
  "server/imageProcessor.ts",
  "server/offlineAI.ts",
  "scripts/setup.sh",
];
for (const file of runtimeFiles) {
  if (!existsSync(file)) continue;
  const content = readFileSync(file, "utf8");
  if (/\bgrafana\s*:|grafana\/grafana|GRAFANA_|grafana_data|aisrm-grafana|proxy_pass\s+http:\/\/grafana\b/i.test(content)) {
    errors.push(`활성 런타임 파일에 Grafana 참조가 있습니다: ${file}`);
  }
  if (/(?:\.cache\/transformers|\/app\/\.cache\/transformers|transformers-models|clip-models)/.test(content) &&
      file !== "scripts/cleanup-temporary-files.sh") {
    errors.push(`활성 런타임 파일에 obsolete Transformers 모델 경로가 있습니다: ${file}`);
  }
}
for (const composeFile of ["docker-compose.yml", "docker-compose.minimal.yml"]) {
  const content = readFileSync(composeFile, "utf8");
  if (!/working_dir:\s*\/app/.test(content) || !/LLAMA_MODEL_PATH:\s*\$\{LLAMA_MODEL_PATH:-\.\/models\/llama\//.test(content)) {
    errors.push(`${composeFile}: relative LLAMA_MODEL_PATH requires working_dir: /app`);
  }
}
if (existsSync("scripts/prepare-offline.sh")) {
  const prep = readFileSync("scripts/prepare-offline.sh", "utf8");
  for (const pattern of [
    "--exclude='.env'", "--exclude='.env.*'", "--exclude='*.tar.gz'",
    "--exclude=node_modules", "--exclude=dist", "--exclude='uploads/*'",
    "--exclude='.cache/*'", "--exclude='models/transformers'",
    "--exclude='test-results'", "--exclude='playwright-report'",
    "--exclude='coverage'", "--exclude='models/llama/*.download*'",
  ]) {
    if (!prep.includes(pattern)) errors.push(`prepare-offline.sh must exclude ${pattern} from source archive`);
  }
}

const modelFiles = spawnSync("find", ["models", "-path", "models/transformers", "-prune", "-o", "-type", "f", "-not", "-name", ".gitkeep", "-print"], {
  encoding: "utf8",
});
if (modelFiles.status === 0 && modelFiles.stdout.trim()) {
  errors.push(`models/ 아래에 커밋 금지 모델 파일이 있습니다:\n${modelFiles.stdout.trim()}`);
}

for (const file of requiredFiles) {
  if (!existsSync(file)) {
    errors.push(`필수 파일이 없습니다: ${file}`);
  }
}

if (existsSync("server/routes.ts")) {
  const routes = readFileSync("server/routes.ts", "utf8");
  const expectedRoute =
    /app\.get\(\s*["']\/product-intro["'][\s\S]*?["']docs["'][\s\S]*?["']AI기반_오류접수시스템_제품소개서\.html["']/;

  if (!expectedRoute.test(routes)) {
    errors.push(
      "/product-intro 라우트가 docs/AI기반_오류접수시스템_제품소개서.html을 가리키지 않습니다.",
    );
  }
} else {
  errors.push("필수 파일이 없습니다: server/routes.ts");
}

const forbiddenPaths = [
  {
    label: "구 load-tests 경로",
    pattern: String.raw`(^|[./"'` + "`" + String.raw`([:space:]])load-tests/`,
  },
  {
    label: "구 루트 monitoring 경로",
    pattern:
      String.raw`(^|[ "'` + "`" + String.raw`([:space:]])(\./)?monitoring/`,
  },
];

for (const { label, pattern } of forbiddenPaths) {
  const result = spawnSync(
    "git",
    [
      "grep",
      "-n",
      "-I",
      "-E",
      pattern,
      "--",
      ".",
      ":(exclude)docs/archive/**",
      ":(exclude)docs/archived/**",
      ":(exclude)dist/**",
      ":(exclude)scripts/verify-project-paths.mjs",
    ],
    { encoding: "utf8" },
  );

  if (result.status === 0) {
    errors.push(`${label}가 다시 사용되고 있습니다:\n${result.stdout.trim()}`);
  } else if (result.status !== 1) {
    errors.push(
      `${label} 검색을 실행하지 못했습니다: ${result.stderr.trim() || "알 수 없는 오류"}`,
    );
  }
}

for (const composeFile of ["docker-compose.yml", "docker-compose.minimal.yml"]) {
  if (!existsSync(composeFile)) {
    continue;
  }

  try {
    execFileSync("docker", ["compose", "-f", composeFile, "config", "--quiet"], {
      stdio: "pipe",
    });
  } catch (error) {
    const details = error.stderr?.toString().trim();
    errors.push(
      `${composeFile}: docker compose config 검사에 실패했습니다.${details ? `\n${details}` : ""}`,
    );
  }
}

if (errors.length > 0) {
  console.error("프로젝트 경로 검증 실패:");
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log("프로젝트 경로와 Docker Compose 구성이 올바릅니다.");