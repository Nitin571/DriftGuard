# DriftGuard

DriftGuard compares an OpenAPI 3.0.x document with a captured HAR file and
turns observed contract drift into an inspectable report. It identifies
undocumented successful paths, request and response schema violations, and
parts of a schema that the analyzer deliberately does not evaluate.

Raw OpenAPI and HAR uploads are parsed in memory; only the aggregated report
and redacted evidence samples are stored.

**Tech stack:** Java 21 · Spring Boot 3 · Spring Data JPA · PostgreSQL · Flyway · React · TypeScript · Vite

## What is in this repository

- `backend/` — a **Java 21 / Spring Boot 3** REST API with the analysis
  engine, Spring Data JPA persistence on PostgreSQL, and Flyway migrations.
  See [backend/README.md](backend/README.md).
- `src/` — the React + TypeScript interface (Vite, Tailwind CSS).
- `api/` — Node.js serverless functions (`/api/analyze`, `/api/reports`,
  `/api/report`) with a JavaScript port of the same engine, used by the
  deployed frontend and backed by Supabase Postgres.
- `engine-core-tests/` — fast unit tests for the JavaScript engine.
- `public/fixtures/` — the OpenAPI and HAR files used by the demo action.

## How the analysis works

1. **OpenAPI loading** — parses the spec and resolves local `$ref`s only.
2. **HAR parsing** — reads recorded requests and responses defensively.
3. **Path matching** — maps each recorded request to an OpenAPI path template.
4. **Schema diffing** — checks request and response bodies against the schema.
5. **Classification** — groups repeated signals into one finding with a count
   and assigns a severity.
6. **Redaction** — strips tokens, cookies and card-like numbers from evidence
   before anything is stored.

## Prerequisites

- Java 21 and Maven (Spring Boot backend).
- PostgreSQL 16 (local Docker is fine for development).
- A current Node.js LTS release and npm (frontend and JavaScript engine).

## Run locally

**Spring Boot backend** — start PostgreSQL, then run the API on port 8080.
Full setup and database environment variables are in
[backend/README.md](backend/README.md).

```bash
cd backend
mvn spring-boot:run
```

**Frontend**

```bash
npm ci
npm run dev
```

## Verify

```bash
# Java backend: 23 unit tests
cd backend && mvn test

# Frontend and JavaScript engine
npm run lint
npx tsc -b --noEmit
node --test engine-core-tests/*.test.mjs
npm run build
```

## Limits and current scope

- **Single-user MVP:** there is no authentication or per-user ownership yet.
  Every report is visible to anyone who can reach the API, so add
  authentication and a `user_id` column before any public multi-user
  deployment.
- The schema evaluator reports `NOT_EVALUATED_SCHEMA` for unsupported
  constructs such as `oneOf`, `anyOf`, `not`, external `$ref`, and
  discriminators rather than guessing.
- OpenAPI documents are limited to 2 MB. Arrays are evaluated up to 20
  elements, `$ref` resolution stops at a depth of 20, and shape
  fingerprinting keeps up to five variants.
- DriftGuard analyzes HAR captures supplied by the user; it is not a live
  traffic proxy or capture tool.
