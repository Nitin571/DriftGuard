package com.driftguard.engine;

import com.driftguard.engine.har.HarParser;
import com.driftguard.engine.model.*;
import com.driftguard.engine.openapi.OpenApiLoader;
import com.driftguard.engine.redact.RedactionUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.models.media.Schema;

import java.util.*;

/**
 * AnalysisPipeline — orchestrates a single DriftGuard analysis run. Pure
 * function of (specText, harText) -> AnalysisResult. No Spring, no
 * persistence — that's exactly what makes PathMatcher / ShapeFingerprinter /
 * SchemaDiffEngine / DriftClassifier independently unit-testable.
 */
@SuppressWarnings("rawtypes")
public final class AnalysisPipeline {

    private AnalysisPipeline() {}

    private static final ObjectMapper MAPPER = new ObjectMapper();

    public static AnalysisResult run(String specText, String specFilename, String harText, String harFilename) {
        NormalizedSpec spec = OpenApiLoader.parse(specText, specFilename);
        List<HarEntry> entries = HarParser.parse(harText, harFilename);

        List<Signal> signals = new ArrayList<>();
        int matchedCount = 0;
        int bodiesUnavailable = 0;

        Map<String, List<HarEntry>> unmatchedGroups = new LinkedHashMap<>();
        Map<String, OperationDef> matchedOps = new LinkedHashMap<>();
        Map<String, List<HarEntry>> matchedOpEntries = new LinkedHashMap<>();

        for (HarEntry entry : entries) {
            OperationDef op = PathMatcher.resolveOperationForRequest(entry.method(), entry.path(), spec.basePaths(), spec.operations());
            if (op == null) {
                String key = entry.method() + "|" + entry.path();
                unmatchedGroups.computeIfAbsent(key, k -> new ArrayList<>()).add(entry);
                continue;
            }
            matchedCount++;
            String opKey = op.method() + "|" + op.pathTemplate();
            matchedOps.putIfAbsent(opKey, op);
            matchedOpEntries.computeIfAbsent(opKey, k -> new ArrayList<>()).add(entry);
        }

        // --- Documentation gap: undocumented paths ---
        for (Map.Entry<String, List<HarEntry>> group : unmatchedGroups.entrySet()) {
            String[] parts = group.getKey().split("\\|", 2);
            String method = parts[0];
            String path = parts.length > 1 ? parts[1] : "";
            for (HarEntry entry : group.getValue()) {
                signals.add(new Signal("DOCUMENTATION_GAP", "UNDOCUMENTED_PATH", method, path, null, null, null,
                        "documented operation", method.toUpperCase() + " " + path, entry.status(), entry.startedDateTime(),
                        buildEvidence(entry)));
            }
        }

        // --- Matched operations: query params, status codes, request/response schema ---
        for (Map.Entry<String, List<HarEntry>> opEntries : matchedOpEntries.entrySet()) {
            OperationDef op = matchedOps.get(opEntries.getKey());
            for (HarEntry entry : opEntries.getValue()) {
                for (HarEntry.QueryParam q : entry.query()) {
                    if (!op.queryParams().contains(q.name())) {
                        signals.add(new Signal("DOCUMENTATION_GAP", "UNDOCUMENTED_QUERY_PARAM", op.method(), op.pathTemplate(),
                                null, q.name(), null, "declared query parameter", q.name(), entry.status(), entry.startedDateTime(),
                                buildEvidence(entry)));
                    }
                }

                boolean hasExactStatus = op.responses().containsKey(String.valueOf(entry.status()));
                boolean hasDefaultStatus = op.responses().containsKey("default");
                if (!hasExactStatus && !hasDefaultStatus) {
                    signals.add(new Signal("DOCUMENTATION_GAP", "UNDOCUMENTED_STATUS_CODE", op.method(), op.pathTemplate(),
                            entry.status(), null, null, "documented status code", String.valueOf(entry.status()),
                            entry.status(), entry.startedDateTime(), buildEvidence(entry)));
                }

                if (op.requestBody() != null) {
                    if (entry.requestBody().available()) {
                        Schema contentSchema = pickContentSchema(op.requestBody().contentSchemas(), entry.requestBody().mimeType());
                        if (contentSchema != null) {
                            List<Violation> violations = SchemaDiffEngine.diffBody(contentSchema, entry.requestBody().value(), spec.componentSchemas());
                            for (Violation v : violations) {
                                String category = v.type().equals("NOT_EVALUATED_SCHEMA") ? "NOT_EVALUATED" : "REQUEST_VIOLATION";
                                signals.add(new Signal(category, v.type(), op.method(), op.pathTemplate(), null, null,
                                        v.jsonPath(), v.expected(), v.actual(), entry.status(), entry.startedDateTime(), buildEvidence(entry)));
                            }
                        }
                    } else {
                        bodiesUnavailable++;
                    }
                }

                OperationDef.ResponseDef respDef = op.responses().get(String.valueOf(entry.status()));
                if (respDef == null) respDef = op.responses().get("default");
                if (respDef != null) {
                    if (entry.responseBody().available()) {
                        Schema contentSchema = pickContentSchema(respDef.contentSchemas(), entry.responseBody().mimeType());
                        if (contentSchema != null) {
                            List<Violation> violations = SchemaDiffEngine.diffBody(contentSchema, entry.responseBody().value(), spec.componentSchemas());
                            for (Violation v : violations) {
                                String category = v.type().equals("NOT_EVALUATED_SCHEMA") ? "NOT_EVALUATED" : "RESPONSE_VIOLATION";
                                signals.add(new Signal(category, v.type(), op.method(), op.pathTemplate(), entry.status(), null,
                                        v.jsonPath(), v.expected(), v.actual(), entry.status(), entry.startedDateTime(), buildEvidence(entry)));
                            }
                        }
                    } else {
                        bodiesUnavailable++;
                    }
                }
            }
        }

        List<EngineFinding> findings = DriftClassifier.classify(signals);

        Map<String, Integer> byCategory = countBy(findings, EngineFinding::category);
        Map<String, Integer> bySeverity = countBy(findings, EngineFinding::severity);

        ReportSummary summary = new ReportSummary(
                spec.operations().size(), entries.size(), matchedCount, entries.size() - matchedCount,
                bodiesUnavailable, byCategory, bySeverity);

        return new AnalysisResult(summary, findings);
    }

    private static Map<String, Integer> countBy(List<EngineFinding> findings, java.util.function.Function<EngineFinding, String> keyFn) {
        Map<String, Integer> out = new LinkedHashMap<>();
        for (EngineFinding f : findings) out.merge(keyFn.apply(f), 1, Integer::sum);
        return out;
    }

    private static Schema pickContentSchema(Map<String, Schema> content, String mimeType) {
        if (content == null || content.isEmpty()) return null;
        if (mimeType != null && content.containsKey(mimeType)) return content.get(mimeType);
        if (content.containsKey("application/json")) return content.get("application/json");
        for (Map.Entry<String, Schema> e : content.entrySet()) {
            if (e.getKey().contains("json")) return e.getValue();
        }
        return null;
    }

    private static EvidenceSnapshot buildEvidence(HarEntry entry) {
        Map<String, String> reqHeaders = new LinkedHashMap<>();
        entry.requestHeaders().forEach((k, v) -> reqHeaders.put(k, RedactionUtil.redactHeaderValue(k, v)));
        Map<String, String> resHeaders = new LinkedHashMap<>();
        entry.responseHeaders().forEach((k, v) -> resHeaders.put(k, RedactionUtil.redactHeaderValue(k, v)));

        EvidenceSnapshot.RedactedSide reqSide = new EvidenceSnapshot.RedactedSide(
                reqHeaders, entry.query(),
                entry.requestBody().available() ? RedactionUtil.redactDeep(entry.requestBody().value(), MAPPER) : null,
                entry.requestBody().available(), entry.requestBody().reason());

        EvidenceSnapshot.RedactedSide resSide = new EvidenceSnapshot.RedactedSide(
                resHeaders, List.of(),
                entry.responseBody().available() ? RedactionUtil.redactDeep(entry.responseBody().value(), MAPPER) : null,
                entry.responseBody().available(), entry.responseBody().reason());

        return new EvidenceSnapshot(entry.path(), entry.status(), entry.startedDateTime(), reqSide, resSide);
    }
}
