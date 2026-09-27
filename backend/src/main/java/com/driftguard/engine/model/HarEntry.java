package com.driftguard.engine.model;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;

/** One normalized HAR request/response pair, with query string already split out. */
public record HarEntry(
        String method,
        String path,
        List<QueryParam> query,
        int status,
        Map<String, String> requestHeaders,
        Map<String, String> responseHeaders,
        BodyCapture requestBody,
        BodyCapture responseBody,
        String startedDateTime
) {
    public record QueryParam(String name, String value) {}

    /**
     * available=false means "nothing to check" (missing/empty/non-JSON/too-large/truncated) —
     * NEVER treated as a violation, and NEVER treated as proof the contract was satisfied either.
     */
    public record BodyCapture(boolean available, String reason, String mimeType, JsonNode value) {
        public static BodyCapture unavailable(String reason) {
            return new BodyCapture(false, reason, null, null);
        }
    }
}
