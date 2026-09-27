package com.driftguard.engine.model;

import io.swagger.v3.oas.models.media.Schema;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * A single flattened OpenAPI operation (one HTTP method on one path template),
 * independent of the swagger-parser object graph it was extracted from.
 * PathMatcher/SchemaDiffEngine only ever see this shape — never Spring, never
 * a database, never swagger-parser's own request/response wrapper classes.
 *
 * Note: swagger-parser's own API is raw-typed around {@code Schema} (its
 * generic parameter is rarely used meaningfully), so this record follows the
 * same convention rather than fighting it with wildcard captures everywhere.
 */
public record OperationDef(
        String method,
        String pathTemplate,
        List<String> segments,
        Set<String> queryParams,
        Set<String> pathParams,
        RequestBodyDef requestBody, // nullable
        Map<String, ResponseDef> responses, // key: status code as string, or "default"
        String operationId
) {
    public record RequestBodyDef(boolean required, Map<String, Schema> contentSchemas) {}
    public record ResponseDef(Map<String, Schema> contentSchemas) {}
}
