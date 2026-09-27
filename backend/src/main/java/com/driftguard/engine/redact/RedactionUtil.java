package com.driftguard.engine.redact;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Iterator;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Redaction utilities — applied to every evidence sample BEFORE it is
 * persisted or logged. Never store secrets, tokens, cookies, or card-like
 * numbers, even in a "redacted evidence" sample.
 */
public final class RedactionUtil {

    private RedactionUtil() {}

    private static final Pattern SENSITIVE_KEY = Pattern.compile(
            "(?i)(password|passwd|secret|token|api[-_]?key|access[-_]?token|refresh[-_]?token|authorization|private[-_]?key|ssn|social[-_]?security|credit[-_]?card|card[-_]?number|cvv|cvc|pin)");

    private static final Pattern JWT = Pattern.compile("^eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$");
    private static final Pattern CARD_NUMBER = Pattern.compile("^\\d{13,19}$");

    private static final int MAX_STRING_LEN = 500;
    private static final int MAX_ARRAY_ITEMS = 50;
    private static final int MAX_DEPTH = 10;

    public static String redactHeaderValue(String name, String value) {
        if (name == null || value == null) return value;
        String lower = name.toLowerCase();
        if (lower.equals("authorization") || lower.equals("cookie") || lower.equals("set-cookie")
                || lower.equals("x-api-key") || lower.equals("api-key") || lower.equals("proxy-authorization")
                || lower.equals("x-auth-token")) {
            return "[REDACTED]";
        }
        return value;
    }

    private static String redactScalarString(String key, String value) {
        if (key != null && SENSITIVE_KEY.matcher(key).find()) return "[REDACTED]";
        if (JWT.matcher(value).matches()) return "[REDACTED_JWT]";
        if (CARD_NUMBER.matcher(value.replaceAll("[\\s-]", "")).matches()) return "[REDACTED_NUMBER]";
        if (value.length() > MAX_STRING_LEN) return value.substring(0, MAX_STRING_LEN) + "...[TRUNCATED]";
        return value;
    }

    /** Deep-redacts a Jackson JsonNode tree, returning a new tree safe to persist. */
    public static JsonNode redactDeep(JsonNode node, ObjectMapper mapper) {
        return redactDeep(node, mapper, 0);
    }

    private static JsonNode redactDeep(JsonNode node, ObjectMapper mapper, int depth) {
        if (node == null || node.isNull()) return node == null ? com.fasterxml.jackson.databind.node.NullNode.getInstance() : node;
        if (depth > MAX_DEPTH) return mapper.getNodeFactory().textNode("[TRUNCATED_DEPTH]");
        if (node.isArray()) {
            ArrayNode out = mapper.createArrayNode();
            int i = 0;
            for (JsonNode el : node) {
                if (i >= MAX_ARRAY_ITEMS) {
                    out.add("...(" + (node.size() - MAX_ARRAY_ITEMS) + " more)");
                    break;
                }
                out.add(redactDeep(el, mapper, depth + 1));
                i++;
            }
            return out;
        }
        if (node.isObject()) {
            ObjectNode out = mapper.createObjectNode();
            Iterator<Map.Entry<String, JsonNode>> it = node.fields();
            while (it.hasNext()) {
                Map.Entry<String, JsonNode> e = it.next();
                JsonNode child = e.getValue();
                if (SENSITIVE_KEY.matcher(e.getKey()).find()) {
                    out.put(e.getKey(), "[REDACTED]");
                } else if (child.isTextual()) {
                    out.put(e.getKey(), redactScalarString(e.getKey(), child.asText()));
                } else {
                    out.set(e.getKey(), redactDeep(child, mapper, depth + 1));
                }
            }
            return out;
        }
        if (node.isTextual()) {
            return mapper.getNodeFactory().textNode(redactScalarString(null, node.asText()));
        }
        return node;
    }
}
