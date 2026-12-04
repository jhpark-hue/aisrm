# AISRM

AISRM is an AI-assisted issue intake and tracking application. Users can file an issue with a system category, description, and optional screenshots. Staff can review reports and track their resolution. Optional model integrations support title generation and classification.

## Architecture

| Area | Source |
| --- | --- |
| Web UI | `client/` contains the React and Vite interface. |
| API | `server/index.ts` starts Express. `server/routes.ts` handles issue and administrative workflows. |
| Database | `shared/` contains the Drizzle schema. `server/db.ts` connects to PostgreSQL. |
| Authentication | `server/offlineAuth.ts` implements local sign-in. Bootstrap passwords and session secrets are supplied at installation. |
| Optional analytics | `anomaly-service/` contains the Python anomaly detection service. Model weights and production configuration are supplied separately. |

## Local development

See the [development guide](DEVELOPMENT.md) for a step-by-step installation, the architecture diagram, VS Code breakpoints, and troubleshooting. The [hardware table](DEVELOPMENT.md#development-machine) also covers browser testing and optional local AI workloads.

Use Git, Node.js with npm, and a separate development PostgreSQL database. A practical starting point is 4 logical CPU threads, 8 GB RAM, and 20 GB of available SSD storage for the web application and a small test database. This is a planning estimate. Local inference requires additional memory and model storage.

```sh
git clone https://github.com/jhpark-hue/aisrm.git
cd aisrm
npm ci
```

Create an untracked `.env` with local settings. Use independent random passwords and a random session secret. The development server uses port 5000 unless configured otherwise.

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

Use an empty development database. Apply the schema, then launch the server.

```sh
node --env-file=.env node_modules/drizzle-kit/bin.cjs push
node --env-file=.env --import tsx server/index.ts
```

Open the URL printed by the server and use synthetic reports to check the workflow. For VS Code, open the repository with `code .` and start a Node launch configuration with `server/index.ts` as the program, `["--import", "tsx"]` as runtime arguments, and your local `.env` as the environment file. Use breakpoints in `server/routes.ts` to follow a request.

```sh
npm run check
npm run build
npm run test:image-validation
```

This source release omits operational configuration, uploaded files, database snapshots, and model weights. Optional AI and anomaly services require independent configuration and validation.

## Contributing

Open an issue with a reproducible example, then submit a focused pull request with the checks you ran. Use synthetic data and avoid sharing credentials, employee information, or internal service configuration.

## License

See [LICENSE](LICENSE) for the original MIT terms and attribution.
