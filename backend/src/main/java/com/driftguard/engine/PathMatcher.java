package com.driftguard.engine;

import com.driftguard.engine.model.OperationDef;
import java.util.ArrayList;
import java.util.List;

/**
 * PathMatcher — matches an observed request (method + concrete path) against
 * declared OpenAPI operations. Framework/database independent: pure static
 * methods over plain records, safe to unit test with no Spring context.
 *
 * Rules:
 *  - Query strings are ignored entirely (callers strip them before calling in).
 *  - HTTP method must match exactly (case-insensitive).
 *  - A literal segment must match exactly; a "{param}" segment matches any
 *    single non-empty path segment.
 *  - When multiple templates could match, the one with the most literal
 *    (non-parameter) segments wins — i.e. "/users/me" beats "/users/{id}".
 */
public final class PathMatcher {

    private PathMatcher() {}

    public record MatchResult(int literalScore, int paramCount) {}

    public static List<String> parseSegments(String path) {
        List<String> out = new ArrayList<>();
        for (String s : path.split("/")) {
            if (!s.isEmpty()) out.add(s);
        }
        return out;
    }

    public static MatchResult matchTemplate(List<String> templateSegments, List<String> observedSegments) {
        if (templateSegments.size() != observedSegments.size()) return null;
        int literalScore = 0;
        for (int i = 0; i < templateSegments.size(); i++) {
            String t = templateSegments.get(i);
            String o = observedSegments.get(i);
            boolean isParam = t.startsWith("{") && t.endsWith("}");
            if (isParam) {
                if (o.isEmpty()) return null;
                continue;
            }
            if (!t.equals(o)) return null;
            literalScore++;
        }
        return new MatchResult(literalScore, templateSegments.size() - literalScore);
    }

    public static String stripBasePath(String path, String basePath) {
        if (basePath == null || basePath.isEmpty()) return path;
        if (path.equals(basePath)) return "/";
        if (path.startsWith(basePath + "/")) {
            String rest = path.substring(basePath.length());
            return rest.isEmpty() ? "/" : rest;
        }
        return null;
    }

    private record ScoredOperation(OperationDef op, MatchResult result) {}

    private static ScoredOperation findBestScored(String method, String observedPath, List<OperationDef> operations) {
        List<String> observedSegments = parseSegments(observedPath);
        String m = method.toLowerCase();
        ScoredOperation best = null;
        for (OperationDef op : operations) {
            if (!op.method().equals(m)) continue;
            MatchResult result = matchTemplate(op.segments(), observedSegments);
            if (result == null) continue;
            if (best == null || result.literalScore() > best.result().literalScore()) {
                best = new ScoredOperation(op, result);
            }
        }
        return best;
    }

    /** Tries every declared server basePath (OpenAPI 3 puts basePaths inside servers[].url). */
    public static OperationDef resolveOperationForRequest(String method, String rawPath, List<String> basePaths, List<OperationDef> operations) {
        ScoredOperation best = null;
        for (String bp : basePaths) {
            String stripped = stripBasePath(rawPath, bp);
            if (stripped == null) continue;
            ScoredOperation candidate = findBestScored(method, stripped, operations);
            if (candidate != null && (best == null || candidate.result().literalScore() > best.result().literalScore())) {
                best = candidate;
            }
        }
        return best == null ? null : best.op();
    }
}
