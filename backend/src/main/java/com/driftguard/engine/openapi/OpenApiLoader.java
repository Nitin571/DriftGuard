package com.driftguard.engine.openapi;

import com.driftguard.engine.ValidationException;
import com.driftguard.engine.model.NormalizedSpec;
import com.driftguard.engine.model.OperationDef;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.servers.Server;
import io.swagger.v3.parser.OpenAPIV3Parser;
import io.swagger.v3.parser.core.models.ParseOptions;
import io.swagger.v3.parser.core.models.SwaggerParseResult;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Defensive OpenAPI 3.0.x loader built on swagger-parser. Refs are left
 * unresolved by swagger-parser itself (resolve=false, resolveFully=false) —
 * DriftGuard performs its own *local-only* $ref resolution downstream in
 * SchemaDiffEngine, which is what actually blocks external references rather
 * than trusting swagger-parser to fetch (and potentially call out to) them.
 */
public final class OpenApiLoader {

    private OpenApiLoader() {}

    public static final long MAX_SPEC_BYTES = 2L * 1024 * 1024; // 2MB
    private static final List<String> METHODS_ORDER = List.of("get", "put", "post", "delete", "options", "head", "patch", "trace");

    public static NormalizedSpec parse(String specText, String filename) {
        if (specText == null || specText.isEmpty()) throw new ValidationException("OpenAPI file is empty");
        if (specText.getBytes(StandardCharsets.UTF_8).length > MAX_SPEC_BYTES) {
            throw new ValidationException("OpenAPI file exceeds the 2MB size limit");
        }
        String lower = filename == null ? "" : filename.toLowerCase();
        if (!(lower.endsWith(".yaml") || lower.endsWith(".yml") || lower.endsWith(".json"))) {
            throw new ValidationException("OpenAPI file must be .yaml, .yml, or .json");
        }

        ParseOptions options = new ParseOptions();
        options.setResolve(false);       // do not eagerly resolve $ref (avoids following external/remote refs)
        options.setResolveFully(false);
        options.setValidateInternalRefs(false);

        SwaggerParseResult result;
        try {
            result = new OpenAPIV3Parser().readContents(specText, null, options);
        } catch (Exception e) {
            throw new ValidationException("Failed to parse OpenAPI file: " + e.getMessage());
        }

        OpenAPI doc = result.getOpenAPI();
        if (doc == null) {
            String messages = result.getMessages() == null ? "unknown error" : String.join("; ", result.getMessages());
            throw new ValidationException("Failed to parse OpenAPI file: " + messages);
        }
        if (doc.getOpenapi() == null || !doc.getOpenapi().startsWith("3.0")) {
            throw new ValidationException("Only OpenAPI 3.0.x documents are supported");
        }

        return normalize(doc);
    }

    private static List<String> extractBasePaths(OpenAPI doc) {
        Set<String> bases = new LinkedHashSet<>();
        bases.add("");
        List<Server> servers = doc.getServers();
        if (servers != null) {
            for (Server s : servers) {
                try {
                    String url = s.getUrl() == null ? "" : s.getUrl();
                    String path = url.startsWith("http") ? URI.create(url).getPath() : url;
                    if (path != null && !path.isEmpty() && !path.equals("/")) {
                        bases.add(path.endsWith("/") ? path.substring(0, path.length() - 1) : path);
                    } else {
                        bases.add("");
                    }
                } catch (Exception e) {
                    bases.add("");
                }
            }
        }
        return new ArrayList<>(bases);
    }

    private static List<String> parseSegments(String pathTemplate) {
        List<String> out = new ArrayList<>();
        for (String s : pathTemplate.split("/")) if (!s.isEmpty()) out.add(s);
        return out;
    }

    private static Map<String, Schema> extractContentSchemas(Content content) {
        Map<String, Schema> out = new LinkedHashMap<>();
        if (content == null) return out;
        for (Map.Entry<String, MediaType> e : content.entrySet()) {
            if (e.getValue() != null && e.getValue().getSchema() != null) {
                out.put(e.getKey(), e.getValue().getSchema());
            }
        }
        return out;
    }

    private static NormalizedSpec normalize(OpenAPI doc) {
        Map<String, Schema> components = (doc.getComponents() != null && doc.getComponents().getSchemas() != null)
                ? doc.getComponents().getSchemas() : Map.of();
        List<String> basePaths = extractBasePaths(doc);
        List<OperationDef> operations = new ArrayList<>();

        if (doc.getPaths() != null) {
            for (Map.Entry<String, PathItem> pathEntry : doc.getPaths().entrySet()) {
                String pathTemplate = pathEntry.getKey();
                PathItem pathItem = pathEntry.getValue();
                if (pathItem == null) continue;

                List<Parameter> pathLevelParams = pathItem.getParameters() != null ? pathItem.getParameters() : List.of();
                Map<PathItem.HttpMethod, Operation> ops = pathItem.readOperationsMap();

                for (String methodName : METHODS_ORDER) {
                    PathItem.HttpMethod methodKey = PathItem.HttpMethod.valueOf(methodName.toUpperCase());
                    Operation op = ops.get(methodKey);
                    if (op == null) continue;

                    List<Parameter> opParams = op.getParameters() != null ? op.getParameters() : List.of();
                    Set<String> queryParams = new LinkedHashSet<>();
                    Set<String> pathParams = new LinkedHashSet<>();
                    for (Parameter p : pathLevelParams) addParam(p, queryParams, pathParams);
                    for (Parameter p : opParams) addParam(p, queryParams, pathParams);

                    OperationDef.RequestBodyDef requestBody = null;
                    if (op.getRequestBody() != null && op.getRequestBody().getContent() != null) {
                        requestBody = new OperationDef.RequestBodyDef(
                                Boolean.TRUE.equals(op.getRequestBody().getRequired()),
                                extractContentSchemas(op.getRequestBody().getContent()));
                    }

                    Map<String, OperationDef.ResponseDef> responses = new LinkedHashMap<>();
                    if (op.getResponses() != null) {
                        for (Map.Entry<String, ApiResponse> respEntry : op.getResponses().entrySet()) {
                            ApiResponse resp = respEntry.getValue();
                            responses.put(respEntry.getKey(), new OperationDef.ResponseDef(
                                    resp != null ? extractContentSchemas(resp.getContent()) : Map.of()));
                        }
                    }

                    operations.add(new OperationDef(
                            methodName, pathTemplate, parseSegments(pathTemplate), queryParams, pathParams,
                            requestBody, responses, op.getOperationId()));
                }
            }
        }

        return new NormalizedSpec(basePaths, operations, components);
    }

    private static void addParam(Parameter p, Set<String> queryParams, Set<String> pathParams) {
        if (p == null || p.getIn() == null) return;
        if (p.getIn().equals("query")) queryParams.add(p.getName());
        else if (p.getIn().equals("path")) pathParams.add(p.getName());
    }
}
