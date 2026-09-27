package com.driftguard.engine.model;

import java.util.Map;

public record ReportSummary(
        int totalOperations,
        int totalEntries,
        int matchedEntries,
        int unmatchedEntries,
        int bodiesUnavailable,
        Map<String, Integer> byCategory,
        Map<String, Integer> bySeverity
) {}
