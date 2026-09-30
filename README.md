# DriftGuard

DriftGuard compares an OpenAPI 3.0.x document with a captured HAR file and
turns observed contract drift into an inspectable report. It identifies
undocumented successful paths, request and response schema violations, and
parts of a schema that the analyzer deliberately does not evaluate.

The application is a Vite/React frontend backed by a Java 21 Spring Boot API
and PostgreSQL. The raw OpenAPI and HAR uploads are parsed in memory; only the
aggregated report and redacted evidence samples are persisted.

## What is in this repository

- `src/` — the React interface.
- `backend/` — the Java 21 / Spring Boot API, persistence, authentication,
  and analysis engine.
- `public/fixtures/` — the OpenAPI and HAR files used by the demo action.
- `server/engine/` — a dependency-free JavaScript mirror used only by the fast
  engine unit tests and the local demo script. It is not an API or database
  runtime.

## Prerequisites

- A current Node.js LTS release and npm.
- Java 21 and Maven.
- PostgreSQL 16 (local Docker is fine for development).

## Run locally

Install the locked dependencies first:

```bash
npm ci
```

Start PostgreSQL and the Spring API first. Detailed backend setup and the
database environment variables are in [backend/README.md](backend/README.md).

Then start the frontend:

```bash
npm run dev
```

Vite proxies `/api/*` to Spring on `http://localhost:8080`. Create an account
from the application sign-in screen; Spring stores the BCrypt password hash and
returns a short-lived JWT. No managed auth or database service is required.

## Verify

```bash
npm run lint
npx tsc -b --noEmit
node --test engine-core-tests/*.test.mjs
npm run build
```

`npm run build` performs the TypeScript build and emits the Vite production
bundle to `dist/`. Run `mvn test` in `backend/` to verify the Spring module.

## Operational and security limits

- Spring Security authenticates browser requests with a bearer JWT and scopes
  every report operation to the authenticated application user.
- The Spring API allows the configured development frontend origin only.
- The schema evaluator intentionally reports `NOT_EVALUATED_SCHEMA` for
  unsupported constructs such as `oneOf`, `anyOf`, `not`, external `$ref`, and
  discriminators rather than guessing.
- Uploads are bounded to 2 MB for OpenAPI documents, 5 MB for HAR files, and
  5,000 HAR entries. Arrays are evaluated up to 20 elements and shape
  fingerprinting retains up to five variants.
- DriftGuard analyzes HAR captures supplied by the user; it is not a live
  traffic proxy or capture tool.

## Deployment

Deploy the Spring API and PostgreSQL together on a Java-capable host. Serve the
Vite build from the same origin or set `DRIFTGUARD_CORS_ORIGIN` to the frontend
origin. Set a strong `DRIFTGUARD_JWT_SECRET` and database credentials through
the host's private environment-variable settings.
# DriftGuard
