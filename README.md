# AISRM · AI 기반 오류·변경 요청 관리 시스템

AISRM은 주식회사 에이아이아테나(AI ATENA)의 테스트 오류 접수와 처리 이력 관리 프로젝트입니다. 단위·통합·사용자 테스트에서 발견한 오류와 개선 요청을 접수하고, 담당자의 검토·승인과 개발팀의 수정·처리 이력 관리를 지원합니다.

- 시스템 분류, 오류 설명과 화면 이미지를 포함한 오류 접수
- 보고서·변경 요청의 검토·승인과 처리 현황 관리
- 축적된 오류 정보와 해결 사례를 활용한 유사 오류 및 과거 처리 내역 검색
- 검색·모델 서비스 구성에 따른 지식 검색과 AI 대응 가이드

AI 분석과 안내 기능에는 별도 모델·서비스 설정이 필요합니다. 운영 설정, 실제 접수 데이터와 모델 가중치는 공개 소스에 포함되지 않습니다.

[AI ATENA 회사 홈페이지](https://www.aiatena.com/) · [공개 프로젝트 소개](https://www.aiatena.com/research/projects/) · [개발 환경 안내](DEVELOPMENT.md)

이용 조건과 저작권 표기는 [LICENSE](LICENSE)를 확인해 주세요.

## English overview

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
