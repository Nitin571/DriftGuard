package com.driftguard.engine.model;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;

/** A single redacted, storable evidence sample — the raw HAR entry is never persisted. */
public record EvidenceSnapshot(
        String observedPath,
        Integer observedStatus,
        String capturedAt,
        RedactedSide request,
        RedactedSide response
) {
    public record RedactedSide(Map<String, String> headers, List<HarEntry.QueryParam> query, JsonNode body, boolean bodyAvailable, String bodyUnavailableReason) {}
}
