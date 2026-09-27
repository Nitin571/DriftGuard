package com.driftguard.api.dto;

import java.time.Instant;
import java.util.Map;

public record ReportListItemDto(
        Long id, String name, String specFilename, String harFilename,
        Integer totalOperations, Integer totalEntries, Integer matchedEntries,
        Integer unmatchedEntries, Integer bodiesUnavailable, Map<String, Object> summary, Instant createdAt
) {}
