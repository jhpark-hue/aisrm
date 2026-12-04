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

Run these commands in the repository root. Apply the schema to your empty development database before starting the API.

```sh
node --env-file=.env node_modules/drizzle-kit/bin.cjs push
node --env-file=.env --import tsx server/index.ts
```

Open `http://127.0.0.1:5000`. The web UI and API share this port in development.

1. In a second terminal, run `curl -fsS http://127.0.0.1:5000/health`. HTTP 200 confirms the health route responds.
2. Open `/report` in the browser. Submit a synthetic issue, then use the staff interface to verify that the issue appears and can be reopened. Use your local bootstrap account for authenticated screens.
3. If the workflow needs an attachment, try a small synthetic PNG to exercise the upload path. Check any model-assisted behavior separately with a configured development provider.

The positive workflow above is a local smoke-check procedure. The publication checks covered TypeScript and bundling. They did not include a live installation or a model integration.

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

## 4. Build and test

```sh
npm run check
npm run build
npm run test:image-validation
```

The build produces the Express bundle at `dist/index.js` and the browser assets at `dist/public/`. TypeScript and both bundles passed in the initial public release check. Nine image tests passed. Two WebP tests failed during temporary file cleanup with a Windows file lock. Use Linux or WSL to reproduce that suite without the same Windows file-lock behavior.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Database connection or missing table | Confirm that `.env` loaded, PostgreSQL is listening, and the schema command used the same development database as the API. |
| Staff sign-in does not work in a fresh database | Confirm `OFFLINE_MODE=true`, `ENABLE_AUTH=true`, and that the bootstrap credentials meet the local validation rules. Check startup output for account-creation errors. |
| HTTP port already in use | Stop the other local process or change `PORT` in `.env`. Use the same port in the browser and health check. |
| AI, OCR, or anomaly features fail | Check the relevant service availability and settings individually. Model weights and deployment-specific settings are supplied separately. |
