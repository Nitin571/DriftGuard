package com.driftguard.engine.model;

import io.swagger.v3.oas.models.media.Schema;
import java.util.List;
import java.util.Map;

/** Result of OpenApiLoader.parse(): everything downstream engine code needs, and nothing else. */
public record NormalizedSpec(
        List<String> basePaths,
        List<OperationDef> operations,
        Map<String, Schema> componentSchemas
) {}
