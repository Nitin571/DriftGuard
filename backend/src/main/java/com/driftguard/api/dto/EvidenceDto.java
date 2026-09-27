package com.driftguard.api.dto;

import java.time.Instant;
import java.util.Map;

public record EvidenceDto(
        Long id, String observedPath, Integer observedStatus, Instant capturedAt,
        Map<String, Object> redactedRequest, Map<String, Object> redactedResponse
) {}
