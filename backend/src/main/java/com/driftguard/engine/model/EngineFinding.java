package com.driftguard.engine.model;

import java.util.List;

/** One deduplicated, aggregated finding — exactly what gets persisted as one `findings` row. */
public record EngineFinding(
        String category,
        String type,
        String severity,
        String method,
        String pathTemplate,
        Integer statusCode,
        String paramName,
        String jsonPath,
        String expected,
        String actual,
        int count,
        String firstSeen,
        String lastSeen,
        List<EvidenceSnapshot> evidence
) {}
