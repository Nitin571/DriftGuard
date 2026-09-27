package com.driftguard.api.dto;

import jakarta.validation.constraints.NotBlank;

public record AnalyzeRequest(
        String reportName,
        @NotBlank(message = "specText is required") String specText,
        @NotBlank(message = "specFilename is required") String specFilename,
        @NotBlank(message = "harText is required") String harText,
        @NotBlank(message = "harFilename is required") String harFilename
) {}
