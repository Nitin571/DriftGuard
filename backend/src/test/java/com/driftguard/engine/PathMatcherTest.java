package com.driftguard.engine;

import com.driftguard.engine.model.OperationDef;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class PathMatcherTest {

    private static OperationDef op(String method, String pathTemplate) {
        return new OperationDef(method, pathTemplate, PathMatcher.parseSegments(pathTemplate),
                Set.of(), Set.of(), null, java.util.Map.of(), null);
    }

    @Test
    void parseSegments_stripsSlashesAndHandlesRoot() {
        assertEquals(List.of("users", "42"), PathMatcher.parseSegments("/users/42"));
        assertEquals(List.of("users", "42"), PathMatcher.parseSegments("/users/42/"));
        assertEquals(List.of(), PathMatcher.parseSegments("/"));
    }

    @Test
    void matchTemplate_literalSegmentsMustMatchExactly() {
        assertEquals(2, PathMatcher.matchTemplate(List.of("users", "me"), List.of("users", "me")).literalScore());
        assertNull(PathMatcher.matchTemplate(List.of("users", "me"), List.of("users", "you")));
    }

    @Test
    void matchTemplate_paramSegmentsMatchAnyNonEmptyValue() {
        var result = PathMatcher.matchTemplate(List.of("users", "{id}"), List.of("users", "42"));
        assertEquals(1, result.literalScore());
        assertNull(PathMatcher.matchTemplate(List.of("users", "{id}"), List.of("users", "")));
    }

    @Test
    void resolveOperationForRequest_prefersLiteralRouteOverParameterized() {
        var operations = List.of(op("get", "/users/{id}"), op("get", "/users/me"));
        var match = PathMatcher.resolveOperationForRequest("get", "/users/me", List.of(""), operations);
        assertEquals("/users/me", match.pathTemplate());
    }

    @Test
    void resolveOperationForRequest_fallsBackToParameterizedRoute() {
        var operations = List.of(op("get", "/users/{id}"), op("get", "/users/me"));
        var match = PathMatcher.resolveOperationForRequest("get", "/users/42", List.of(""), operations);
        assertEquals("/users/{id}", match.pathTemplate());
    }

    @Test
    void resolveOperationForRequest_matchesHttpMethod() {
        var operations = List.of(op("get", "/tasks"), op("post", "/tasks"));
        var match = PathMatcher.resolveOperationForRequest("post", "/tasks", List.of(""), operations);
        assertEquals("post", match.method());
    }

    @Test
    void resolveOperationForRequest_returnsNullForUndocumentedPaths() {
        var operations = List.of(op("get", "/tasks"));
        assertNull(PathMatcher.resolveOperationForRequest("get", "/tasks/42/history", List.of(""), operations));
    }

    @Test
    void resolveOperationForRequest_triesMultipleBasePaths() {
        var operations = List.of(op("get", "/tasks"));
        assertNotNull(PathMatcher.resolveOperationForRequest("get", "/v1/tasks", List.of("", "/v1"), operations));
    }
}
