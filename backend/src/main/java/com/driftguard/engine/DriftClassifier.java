package com.driftguard.engine;

import com.driftguard.engine.model.EngineFinding;
import com.driftguard.engine.model.Signal;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * DriftClassifier — takes a flat list of raw per-occurrence Signals and:
 *   1. Groups them into a single Finding per distinct issue identity (so
 *      reports never double-count the same drift as N separate rows).
 *   2. Assigns severity per finding type.
 *   3. Applies the "failed requests don't prove undocumented endpoints" rule:
 *      an UNDOCUMENTED_PATH group is only reported if at least one occurrence
 *      succeeded (HTTP status < 400).
 *   4. Caps stored evidence samples per finding independently of `count`,
 *      which always reflects the true occurrence total.
 */
public final class DriftClassifier {

    private DriftClassifier() {}

    private static final Map<String, String> SEVERITY = Map.ofEntries(
            Map.entry("UNDOCUMENTED_PATH", "HIGH"),
            Map.entry("UNDOCUMENTED_QUERY_PARAM", "MEDIUM"),
            Map.entry("UNDOCUMENTED_STATUS_CODE", "MEDIUM"),
            Map.entry("MISSING_REQUIRED_FIELD", "HIGH"),
            Map.entry("TYPE_MISMATCH", "MEDIUM"),
            Map.entry("UNEXPECTED_ADDITIONAL_PROPERTY", "LOW"),
            Map.entry("NULL_NOT_ALLOWED", "MEDIUM"),
            Map.entry("NOT_EVALUATED_SCHEMA", "INFO")
    );

    private static String groupKey(Signal s) {
        return String.join("||",
                nullToEmpty(s.category()), nullToEmpty(s.type()), nullToEmpty(s.method()),
                nullToEmpty(s.pathTemplate()), s.statusCode() == null ? "" : s.statusCode().toString(),
                nullToEmpty(s.paramName()), nullToEmpty(s.jsonPath()), nullToEmpty(s.expected()));
    }

    private static String nullToEmpty(String s) { return s == null ? "" : s; }

    private static class Group {
        Signal first;
        int count = 0;
        List<Signal> occurrences = new ArrayList<>();
        String firstSeen;
        String lastSeen;
    }

    public static List<EngineFinding> classify(List<Signal> signals) {
        return classify(signals, 3);
    }

    public static List<EngineFinding> classify(List<Signal> signals, int maxEvidence) {
        Map<String, Group> groups = new LinkedHashMap<>();
        for (Signal s : signals) {
            String key = groupKey(s);
            Group g = groups.computeIfAbsent(key, k -> new Group());
            if (g.first == null) {
                g.first = s;
                g.firstSeen = s.observedAt();
                g.lastSeen = s.observedAt();
            }
            g.count++;
            g.occurrences.add(s);
            if (s.observedAt() != null) {
                if (g.firstSeen == null || s.observedAt().compareTo(g.firstSeen) < 0) g.firstSeen = s.observedAt();
                if (g.lastSeen == null || s.observedAt().compareTo(g.lastSeen) > 0) g.lastSeen = s.observedAt();
            }
        }

        List<EngineFinding> findings = new ArrayList<>();
        for (Group g : groups.values()) {
            Signal f = g.first;
            if (f.type().equals("UNDOCUMENTED_PATH")) {
                boolean hasSuccess = g.occurrences.stream().anyMatch(o -> o.httpStatus() < 400);
                if (!hasSuccess) continue; // rule: failed-only traffic never proves an undocumented endpoint
            }
            List<com.driftguard.engine.model.EvidenceSnapshot> evidence = new ArrayList<>();
            for (int i = 0; i < g.occurrences.size() && i < maxEvidence; i++) {
                if (g.occurrences.get(i).evidence() != null) evidence.add(g.occurrences.get(i).evidence());
            }
            Set<String> actualSet = new LinkedHashSet<>();
            for (Signal s : g.occurrences) {
                if (s.actual() != null) actualSet.add(s.actual());
                if (actualSet.size() >= 5) break;
            }
            findings.add(new EngineFinding(
                    f.category(), f.type(), SEVERITY.getOrDefault(f.type(), "INFO"), f.method(), f.pathTemplate(),
                    f.statusCode(), f.paramName(), f.jsonPath(), f.expected(), String.join(", ", actualSet),
                    g.count, g.firstSeen, g.lastSeen, evidence
            ));
        }
        return findings;
    }
}
