package com.driftguard.engine;

import com.driftguard.engine.model.EngineFinding;
import com.driftguard.engine.model.Signal;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class DriftClassifierTest {

    private static Signal signal(int httpStatus, String pathTemplate) {
        return new Signal("DOCUMENTATION_GAP", "UNDOCUMENTED_PATH", "get", pathTemplate, null, null, null,
                "documented operation", "GET " + pathTemplate, httpStatus, "2026-01-01T00:00:00Z", null);
    }

    @Test
    void classify_aggregatesRepeatedOccurrencesIntoOneFindingWithCount() {
        List<EngineFinding> findings = DriftClassifier.classify(List.of(signal(200, "/x"), signal(200, "/x"), signal(200, "/x")));
        assertEquals(1, findings.size());
        assertEquals(3, findings.get(0).count());
    }

    @Test
    void classify_distinctIssuesNeverMerge() {
        List<EngineFinding> findings = DriftClassifier.classify(List.of(signal(200, "/a"), signal(200, "/b")));
        assertEquals(2, findings.size());
    }

    @Test
    void classify_undocumentedPathRequiresAtLeastOneSuccess() {
        assertEquals(0, DriftClassifier.classify(List.of(signal(404, "/x"), signal(500, "/x"))).size());

        List<EngineFinding> findings = DriftClassifier.classify(List.of(signal(404, "/x"), signal(200, "/x")));
        assertEquals(1, findings.size());
        assertEquals(2, findings.get(0).count());
    }

    @Test
    void classify_assignsSeverityByType() {
        Signal missingReq = new Signal("REQUEST_VIOLATION", "MISSING_REQUIRED_FIELD", "post", "/tasks", null, null,
                "$.name", "name", "absent", 201, "2026-01-01T00:00:00Z", null);
        assertEquals("HIGH", DriftClassifier.classify(List.of(missingReq)).get(0).severity());
    }
}
