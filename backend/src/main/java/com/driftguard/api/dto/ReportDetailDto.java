package com.driftguard.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record ReportDetailDto(
        Long id, String name, String specFilename, String harFilename,
        Integer totalOperations, Integer totalEntries, Integer matchedEntries,
        Integer unmatchedEntries, Integer bodiesUnavailable, Map<String, Object> summary,
        Instant createdAt, List<FindingDto> findings
) {}
