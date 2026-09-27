-- DriftGuard schema. Single-user/local MVP: no user_id/ownership column yet
-- (see backend/README.md limitations before any public multi-user deployment).

CREATE TABLE reports (
    id                  BIGSERIAL PRIMARY KEY,
    name                TEXT NOT NULL,
    spec_filename       TEXT,
    har_filename        TEXT,
    total_operations    INTEGER DEFAULT 0,
    total_entries       INTEGER DEFAULT 0,
    matched_entries     INTEGER DEFAULT 0,
    unmatched_entries   INTEGER DEFAULT 0,
    bodies_unavailable  INTEGER DEFAULT 0,
    summary             JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE findings (
    id             BIGSERIAL PRIMARY KEY,
    report_id      BIGINT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    category       TEXT NOT NULL,
    type           TEXT NOT NULL,
    severity       TEXT NOT NULL,
    method         TEXT,
    path_template  TEXT,
    status_code    INTEGER,
    param_name     TEXT,
    json_path      TEXT,
    expected       TEXT,
    actual         TEXT,
    count          INTEGER NOT NULL DEFAULT 1,
    first_seen     TIMESTAMPTZ,
    last_seen      TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_findings_report_id ON findings(report_id);

CREATE TABLE evidence_samples (
    id                 BIGSERIAL PRIMARY KEY,
    finding_id         BIGINT NOT NULL REFERENCES findings(id) ON DELETE CASCADE,
    observed_path      TEXT,
    observed_status    INTEGER,
    captured_at        TIMESTAMPTZ,
    redacted_request   JSONB,
    redacted_response  JSONB,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_evidence_finding_id ON evidence_samples(finding_id);
