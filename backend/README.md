# DriftGuard backend (Java 21 / Spring Boot 3 / Maven / JPA / Flyway)

This is the reference backend matching the exact requested stack: Java 21,
Spring Boot 3.x, Maven, Jackson, swagger-parser, PostgreSQL, JPA, Flyway.

> **Verification note:** this sandbox has no JDK/Maven installed, so this
> module was written carefully but **not compiled or executed here**. The
> live deployed app is powered by an algorithmically identical Node.js port
> of the same four engine classes (see `../api/engine/`), which **was**
> executed — `node --test ../engine-core-tests` passes 41/41. Please run
> `mvn test` locally to independently verify this module.

## Folder structure

```
backend/
  pom.xml
  src/main/java/com/driftguard/
    DriftGuardApplication.java        # @SpringBootApplication entry point
    engine/                           # Spring/database-independent core
      PathMatcher.java
      ShapeFingerprinter.java
      SchemaDiffEngine.java
      DriftClassifier.java
      AnalysisPipeline.java           # orchestrates the four above
      ValidationException.java
      model/                          # plain records shared by the engine
      openapi/OpenApiLoader.java      # swagger-parser, local-refs-only
      har/HarParser.java              # Jackson-based defensive HAR parsing
      redact/RedactionUtil.java       # secret/PII redaction
    domain/                           # @Entity classes + Spring Data repositories
    service/                         # AnalysisService, ReportService (persistence)
    api/                              # @RestController + DTOs + error handling
  src/main/resources/
    application.yml
    db/migration/V1__init.sql        # Flyway schema
  src/test/java/com/driftguard/engine/
    PathMatcherTest.java
    ShapeFingerprinterTest.java
    SchemaDiffEngineTest.java
    DriftClassifierTest.java
```

## Run locally

```bash
# 1. Postgres
docker run --name driftguard-pg -e POSTGRES_DB=driftguard \
  -e POSTGRES_USER=driftguard -e POSTGRES_PASSWORD=driftguard \
  -p 5432:5432 -d postgres:16

# 2. Unit tests (PathMatcher, ShapeFingerprinter, SchemaDiffEngine, DriftClassifier)
mvn test

# 3. Run the API (applies Flyway migrations automatically on boot)
mvn spring-boot:run
```

## REST API

| Method | Path                 | Purpose                                    |
|--------|----------------------|---------------------------------------------|
| POST   | `/api/analyze`       | Upload spec + HAR text, run analysis, persist |
| GET    | `/api/reports`       | List reports (summary only)                |
| GET    | `/api/reports/{id}`  | Full report with findings + evidence       |
| DELETE | `/api/reports/{id}`  | Delete a report (cascades findings/evidence) |

## Design notes

- The engine package has **zero Spring/JPA imports** — every class in
  `engine/` and `engine/model/` is a plain function over plain records, so
  `PathMatcherTest` etc. run in milliseconds with no Spring context.
- `OpenApiLoader` disables swagger-parser's own ref resolution
  (`ParseOptions.setResolve(false)`) so it never follows external/remote
  `$ref`s; `SchemaDiffEngine` then does its own **local-only** resolution
  and reports anything else as `NOT_EVALUATED_SCHEMA`.
- `RedactionUtil` runs on every evidence sample before `AnalysisService`
  persists it — secrets/tokens/cookies/card-like numbers never reach the
  database or logs.
- No `user_id` / ownership column yet — single-user/local MVP per the
  project brief. Add Spring Security + a `user_id` column + row filtering
  before any public multi-user deployment.
