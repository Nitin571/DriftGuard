package com.driftguard.api.dto;

import com.driftguard.engine.model.ReportSummary;

public record AnalyzeResponse(Long reportId, ReportSummary summary) {}
