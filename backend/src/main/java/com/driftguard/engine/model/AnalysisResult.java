package com.driftguard.engine.model;

import java.util.List;

public record AnalysisResult(ReportSummary summary, List<EngineFinding> findings) {}
