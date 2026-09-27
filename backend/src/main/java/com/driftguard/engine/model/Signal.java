package com.driftguard.engine.model;

/**
 * One raw, per-occurrence observation feeding DriftClassifier — e.g. "this request
 * hit an undocumented query param" or "this response body was missing a required field".
 * DriftClassifier groups many Signals sharing the same identity into one Finding.
 */
public record Signal(
        String category,
        String type,
        String method,
        String pathTemplate,
        Integer statusCode,
        String paramName,
        String jsonPath,
        String expected,
        String actual,
        int httpStatus,
        String observedAt,
        EvidenceSnapshot evidence
) {}
