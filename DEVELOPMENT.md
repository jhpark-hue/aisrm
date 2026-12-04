# AISRM local development

AISRM is an AI-assisted issue intake and tracking application. This guide covers a clean checkout, a development database, local startup and debugging, and checks for a first contribution. Use synthetic issue descriptions, reporter information, and images.

## Development machine

These are sizing estimates for one developer and a small database. They are not benchmark results or production requirements.

| Workload | Suggested starting point | Comfortable setup |
| --- | --- | --- |
| VS Code, Vite, Express, and PostgreSQL | 4 logical CPU threads, 8 GB RAM, 20 GB free SSD space | 8 threads, 16 GB RAM, 30 GB free SSD space |
| Browser tests, larger fixtures, or concurrent builds | 8 threads, 16 GB RAM, 30 GB free SSD space | 8+ threads, 32 GB RAM, 50 GB free SSD space |
| Local models, OCR, or Python analysis experiments | 8+ threads, 32 GB RAM, 50 GB free SSD space before model downloads | Add RAM, disk space, or GPU memory for the chosen model and workload |

A dedicated GPU is optional for the basic web and database workflow. Model storage, RAM, and GPU memory depend on the selected model, quantization, and context length.

## Architecture

```mermaid
flowchart LR
    UI["React / Vite web app"] --> API["Express API"]
    API --> AUTH["Local sign-in and sessions"]
    API --> DB[("PostgreSQL / Drizzle")]
    API --> IMG["Image validation and processing"]
    API -.-> AI["Optional model, OCR, and retrieval integrations"]
    API -.-> PY["Optional Python anomaly service"]
```

| Path | Responsibility |
| --- | --- |
| [client/](client) | React and Vite screens for issue submission, staff queues, issue details, and administration. |
| [server/index.ts](server/index.ts), [server/routes.ts](server/routes.ts) | Express startup, route registration, health endpoint, and issue workflows. The development server also serves the Vite UI. |
| [server/offlineAuth.ts](server/offlineAuth.ts) | Local sign-in and initial account creation. Installation-specific credentials come from environment variables. |
| [shared/schema.ts](shared/schema.ts), [server/db.ts](server/db.ts), [server/storage.ts](server/storage.ts) | Drizzle schema, PostgreSQL connection, and persistence. |
| [server/imageUploadValidation.ts](server/imageUploadValidation.ts), [server/imageProcessor.ts](server/imageProcessor.ts) | Screenshot validation and image processing. |
| [server/llmService.ts](server/llmService.ts), [server/ragService.ts](server/ragService.ts), [anomaly-service/](anomaly-service) | Optional model, retrieval, and Python anomaly analysis code. |

The normal path is browser → Express validation and authorization → PostgreSQL → response. Image attachments go through a separate validation and processing path. A working web page or health endpoint does not verify the optional model and analytics integrations.

## 1. Install dependencies

Install Git, Node.js with npm, and PostgreSQL. The public build was checked with Node.js 24. On Windows, WSL is an option for running the Linux shell instructions and keeping the development tools together. See [VS Code with WSL](https://code.visualstudio.com/docs/remote/wsl).

```sh
git clone https://github.com/jhpark-hue/aisrm.git
cd aisrm
node --version
npm ci
```

Create an empty development database and a dedicated role authorized to create tables in it. Create an untracked `.env` in the repository root and supply your own local values for the blank entries.

```dotenv
NODE_ENV=development
PORT=5000
OFFLINE_MODE=true
ENABLE_AUTH=true
DATABASE_URL=
SESSION_SECRET=
INITIAL_ADMIN_PASSWORD=
INITIAL_MANAGER_PASSWORD=
```

- Point `DATABASE_URL` at the new development database. The included [Drizzle configuration](drizzle.config.ts) reads that value.
- Generate an independent random session secret and separate unpredictable passwords for the initial administrator and manager. The local authentication setup requires each of these settings to be at least 12 characters when used. For a random value, run `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
- Keep the `.env` file and generated data out of Git. The public checkout contains no populated database or production settings.

## 2. Initialize and run

### Prepare the OCR language files

The server initializes Tesseract with Korean and English at startup. Place `kor.traineddata.gz` and `eng.traineddata.gz` in the repository root before starting the server. The public repository does not bundle these files.

Run this command from the repository root in PowerShell or a POSIX shell. It downloads the two language models from the [official Tesseract tessdata_fast repository](https://github.com/tesseract-ocr/tessdata_fast) and compresses them into the filenames expected by Tesseract.js.

```sh
node --input-type=module -e "import {writeFileSync} from 'node:fs'; import {gzipSync} from 'node:zlib'; for (const lang of ['kor', 'eng']) { const response = await fetch('https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/' + lang + '.traineddata', { signal: AbortSignal.timeout(20000) }); if (!response.ok) throw new Error(lang + ': HTTP ' + response.status); writeFileSync(lang + '.traineddata.gz', gzipSync(Buffer.from(await response.arrayBuffer()))); console.log('Prepared ' + lang); }"
```

On an offline development machine, copy both prepared `.gz` files from a connected machine. To store them outside the repository, set `TESSDATA_PREFIX` in your local `.env` to the directory containing both files. Keep downloaded language files and OCR caches out of commits.

### Initialize PostgreSQL and start the server

Run these commands in the repository root. Apply the schema to your empty development database before starting the API.

```sh
node --env-file=.env node_modules/drizzle-kit/bin.cjs push
node --env-file=.env --import tsx server/index.ts
```

On native Windows, use the following startup command after applying the schema. It preloads the project's `sharp` package before the application imports its image and model dependencies. This resolved the native library loading error observed on Windows with Node.js 24.

```powershell
node --require sharp --env-file=.env --import tsx server/index.ts
```

Open `http://127.0.0.1:5000`. The web UI and API share this port in development.

1. In a second terminal, run `curl -fsS http://127.0.0.1:5000/health`. HTTP 200 confirms the health route responds.
2. Open `/report` in the browser. Submit a synthetic issue, then use the staff interface to verify that the issue appears and can be reopened. Use your local bootstrap account for authenticated screens.
3. If the workflow needs an attachment, try a small synthetic PNG to exercise the upload path. Check any model-assisted behavior separately with a configured development provider.

A fresh Windows checkout passed the local health and report-page checks after adding the OCR files and preloading `sharp`. A synthetic issue with a PNG attachment was submitted and retrieved through the API, and its PostgreSQL row was verified. Live model integrations were outside this check.

## 3. Debug with VS Code

Open the repository root in VS Code. In WSL, run `code .` from the WSL checkout so the debugger and shell use the same Node.js installation. Create `.vscode/launch.json` locally:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug AISRM API",
      "type": "node",
      "request": "launch",
      "runtimeArgs": ["--import", "tsx"],
      "program": "${workspaceFolder}/server/index.ts",
      "cwd": "${workspaceFolder}",
      "envFile": "${workspaceFolder}/.env",
      "env": { "NODE_ENV": "development" },
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

Stop any API process already using the port and start **Debug AISRM API** from **Run and Debug**. Set a breakpoint on the health handler in `server/index.ts` and request `/health` to verify the debugger. For issue handling, set a breakpoint in `server/routes.ts` and repeat the synthetic submission. For UI debugging, use the browser developer tools. See [VS Code Node.js debugging](https://code.visualstudio.com/docs/nodejs/nodejs-debugging).

For a VS Code session running natively on Windows, set `runtimeArgs` to `["--require", "sharp", "--import", "tsx"]`.

## 4. Build and test

```sh
npm run check
npm run build
npm run test:image-validation
```

The build produces the Express bundle at `dist/index.js` and the browser assets at `dist/public/`. The image validation suite checks static and animated WebP, truncated images, and cleanup of rejected uploads. On Windows, validation reads the file into memory before decoding so the decoder does not retain a lock on the upload.

### Reproduce WebP submission and download on Windows

The local Windows check used public commit `3e17561`, a fresh PostgreSQL development database, and the Windows startup command above. Each image was attached to a separate synthetic issue through the API.

| Fixture | Submit issue | Read issue details | Download | Content check |
| --- | --- | --- | --- | --- |
| Static WebP | HTTP 200 | HTTP 200 | HTTP 200 | Byte-for-byte match, one frame |
| Animated WebP | HTTP 200 | HTTP 200 | HTTP 200 | Byte-for-byte match, two frames preserved |

1. Prepare the Korean and English OCR files, initialize an empty local database, and start AISRM with `--require sharp` as above. Use the administrator password configured for that database.
2. In the repository root, save the following as `webp-smoke.mjs`. It generates both images in memory and sends requests only to the loopback server. It creates two disposable issue records in the development database.
3. Run `node --env-file=.env webp-smoke.mjs` from a second terminal. Each row prints the submission, detail, and download status codes followed by the downloaded frame count. Stop the local test server when finished.

```js
import assert from "node:assert/strict";
import sharp from "sharp";

const port = Number(process.env.PORT ?? 5000);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
const base = `http://127.0.0.1:${port}`;
const request = (path, options) =>
  fetch(base + path, { ...options, signal: AbortSignal.timeout(10000) });

const password = process.env.INITIAL_ADMIN_PASSWORD;
assert.ok(password, "Set INITIAL_ADMIN_PASSWORD in the local .env file");
const login = await request("/api/offline/login", {
  method: "POST",
  redirect: "manual",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "admin", password }),
});
assert.ok(login.ok || login.status === 302, `Login: ${login.status}`);
const cookie = login.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
assert.ok(cookie, "Login did not return a session cookie");
const headers = { cookie };

for (const frames of [1, 2]) {
  const kind = frames === 1 ? "static" : "animated";
  const width = 24;
  const pageHeight = 24;
  const frameBytes = width * pageHeight * 3;
  const raw = Buffer.alloc(frameBytes * frames, 50);
  if (frames === 2) raw.fill(220, frameBytes);
  const image = sharp(raw, {
    raw: { width, height: pageHeight * frames, channels: 3, ...(frames === 2 && { pageHeight }) },
  });
  const original = await image.webp(frames === 2 ? { loop: 0, delay: [80, 100] } : {}).toBuffer();
  const title = `Synthetic ${kind} WebP report`;
  const form = new FormData();
  form.append("title", title);
  form.append("content", "Synthetic WebP workflow check only.");
  form.append("system", "역무지원");
  form.append("attachments", new Blob([original], { type: "image/webp" }), `${kind}.webp`);

  const submitted = await request("/api/errors", { method: "POST", headers, body: form });
  assert.equal(submitted.status, 200, `${kind} submission`);
  const { id } = await submitted.json();
  assert.ok(id, "Missing issue ID");
  const details = await request("/api/errors/" + encodeURIComponent(id), { headers });
  assert.equal(details.status, 200, `${kind} detail`);
  const issue = await details.json();
  assert.equal(issue.id, id);
  assert.equal(issue.title, title);
  const paths = Array.isArray(issue.attachments)
    ? issue.attachments
    : JSON.parse(issue.attachments ?? "[]");
  assert.equal(paths.length, 1);
  assert.ok(paths[0].startsWith("/uploads/"));

  const download = await request(paths[0], { headers });
  assert.equal(download.status, 200, `${kind} download`);
  const bytes = Buffer.from(await download.arrayBuffer());
  assert.ok(bytes.equals(original), "Downloaded bytes differ");
  const metadata = await sharp(bytes, { animated: true }).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.pages ?? 1, frames);
  console.log(kind, submitted.status, details.status, download.status, frames);
}
```

### Reproduce the WebP workflow in a Windows browser

This check was performed on Windows with public commit `2356da8`, a fresh local PostgreSQL database, and the OCR and `sharp` setup above. It used the browser's submission form and reporter dashboard.

| Attachment | Submission form | Reporter detail view | Browser download |
| --- | --- | --- | --- |
| Static WebP | Confirmation displayed | Issue and one image displayed | SHA-256 matched the original, one frame |
| Animated WebP | Confirmation displayed | Issue and one image displayed | SHA-256 matched the original, two frames preserved |

**Prepare the system selector.** After applying the schema, connect your SQL client to the disposable development database configured in `.env`. The form reads its system options from the `systems` setting. Add a synthetic option to an empty database:

```sql
INSERT INTO settings (key, value, created_at, updated_at)
VALUES (
  'systems',
  '["Local Test System"]',
  floor(extract(epoch FROM now()))::integer,
  floor(extract(epoch FROM now()))::integer
)
ON CONFLICT (key) DO NOTHING;
```

If the setting already exists, use one of the configured local options. Reload `/report` after adding the setting. Never run the seed against a production database.

**Create sample attachments.** From the repository root, save this as `create-webp-fixtures.mjs` and run `node create-webp-fixtures.mjs` after installing dependencies:

```js
import sharp from "sharp";

for (const frames of [1, 2]) {
  const width = 24;
  const pageHeight = 24;
  const frameBytes = width * pageHeight * 3;
  const raw = Buffer.alloc(frameBytes * frames, 50);
  if (frames === 2) raw.fill(220, frameBytes);
  const image = sharp(raw, {
    raw: { width, height: pageHeight * frames, channels: 3, ...(frames === 2 && { pageHeight }) },
  });
  const options = frames === 2 ? { loop: 0, delay: [80, 100] } : {};
  await image.webp(options).toFile(frames === 2 ? "ui-animated.webp" : "ui-static.webp");
}
```

**Submit, view and download.**

1. Open `http://127.0.0.1:5000/report` (adjust the port if needed). Select **Local Test System**, enter a synthetic reporter name and numeric employee ID, and enter an issue description of at least 10 characters.
2. Attach `ui-static.webp` and check that it appears in the attachment list before submitting. Select **오류 접수** and look for **접수 완료**. Repeat with `ui-animated.webp` and a different synthetic reporter and employee ID.
3. Open `/desk-login` and sign in as the synthetic reporter for each submission. In this fresh local setup, the submission creates a reporter account with the test employee ID as its initial password. Select **신청 내역 보기**, then open the matching report.
4. Click the attachment in the detail view to open the full-size preview and use the browser's image-save function. In PowerShell, compare each saved file with the corresponding original using `Get-FileHash -Algorithm SHA256`. The hashes should match for both files. Inspect each WebP with `sharp(..., { animated: true }).metadata()` to verify one and two frames respectively.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Database connection or missing table | Confirm that `.env` loaded, PostgreSQL is listening, and the schema command used the same development database as the API. |
| Staff sign-in does not work in a fresh database | Confirm `OFFLINE_MODE=true`, `ENABLE_AUTH=true`, and that the bootstrap credentials meet the local validation rules. Check startup output for account-creation errors. |
| HTTP port already in use | Stop the other local process or change `PORT` in `.env`. Use the same port in the browser and health check. |
| Windows startup reports `ERR_DLOPEN_FAILED` for `sharp` | Start the server with `--require sharp`, or add the same preload to the VS Code launch configuration. |
| Startup reports `ENOENT` for a `.traineddata.gz` file | Check that both Korean and English files exist in the project root or the directory specified by `TESSDATA_PREFIX`. |
| AI, OCR, or anomaly features fail | Check the relevant service availability and settings individually. Model weights and deployment-specific settings are supplied separately. |
