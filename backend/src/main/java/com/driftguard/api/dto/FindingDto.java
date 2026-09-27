package com.driftguard.api.dto;

import java.time.Instant;
import java.util.List;

public record FindingDto(
        Long id, String category, String type, String severity, String method, String pathTemplate,
        Integer statusCode, String paramName, String jsonPath, String expected, String actual,
        Integer count, Instant firstSeen, Instant lastSeen, List<EvidenceDto> evidenceSamples
) {}
