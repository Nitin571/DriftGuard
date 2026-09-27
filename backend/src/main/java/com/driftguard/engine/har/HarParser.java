package com.driftguard.engine.har;

import com.driftguard.engine.ValidationException;
import com.driftguard.engine.model.HarEntry;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Defensive HAR (HTTP Archive) loader/normalizer. Missing, empty, non-JSON,
 * or oversized bodies are marked unavailable rather than guessed at — callers
 * must treat unavailable bodies as "nothing to check", never as a violation.
 */
public final class HarParser {

    private HarParser() {}

    public static final long MAX_HAR_BYTES = 5L * 1024 * 1024; // 5MB
    public static final int MAX_HAR_ENTRIES = 5000;
    private static final long MAX_BODY_BYTES_CHECKED = 200_000;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    public static List<HarEntry> parse(String harText, String filename) {
        if (harText == null || harText.isEmpty()) throw new ValidationException("HAR file is empty");
        if (harText.getBytes(StandardCharsets.UTF_8).length > MAX_HAR_BYTES) {
            throw new ValidationException("HAR file exceeds the 5MB size limit");
        }
        String lower = filename == null ? "" : filename.toLowerCase();
        if (!(lower.endsWith(".har") || lower.endsWith(".json"))) {
            throw new ValidationException("HAR file must be .har or .json");
        }

        JsonNode root;
        try {
            root = MAPPER.readTree(harText);
        } catch (Exception e) {
            throw new ValidationException("Failed to parse HAR file: invalid JSON - " + e.getMessage());
        }

        JsonNode entries = root.path("log").path("entries");
        if (!entries.isArray()) throw new ValidationException("HAR file is missing log.entries[]");

        List<HarEntry> out = new ArrayList<>();
        int count = 0;
        for (JsonNode entryNode : entries) {
            if (count >= MAX_HAR_ENTRIES) break;
            HarEntry entry = normalizeEntry(entryNode);
            if (entry != null) out.add(entry);
            count++;
        }
        return out;
    }

    private record UrlParts(String path, List<HarEntry.QueryParam> query) {}

    private static UrlParts safeUrlParse(String url) {
        try {
            URI u = URI.create(url);
            String path = u.getRawPath() != null ? u.getRawPath() : "/";
            List<HarEntry.QueryParam> query = new ArrayList<>();
            String rawQuery = u.getRawQuery();
            if (rawQuery != null && !rawQuery.isEmpty()) {
                for (String kv : rawQuery.split("&")) {
                    if (kv.isEmpty()) continue;
                    int eq = kv.indexOf('=');
                    String name = eq == -1 ? kv : kv.substring(0, eq);
                    String value = eq == -1 ? "" : kv.substring(eq + 1);
                    query.add(new HarEntry.QueryParam(decode(name), decode(value)));
                }
            }
            return new UrlParts(path, query);
        } catch (Exception e) {
            int qIdx = url.indexOf('?');
            if (qIdx == -1) return new UrlParts(url, List.of());
            return new UrlParts(url.substring(0, qIdx), List.of());
        }
    }

    private static String decode(String s) {
        try {
            return URLDecoder.decode(s, StandardCharsets.UTF_8);
        } catch (Exception e) {
            return s;
        }
    }

    private static HarEntry.BodyCapture extractBody(JsonNode contentObj) {
        if (contentObj == null || contentObj.isMissingNode() || contentObj.isNull()) {
            return HarEntry.BodyCapture.unavailable("missing");
        }
        if (contentObj.has("_error")) return HarEntry.BodyCapture.unavailable("har_capture_error");
        JsonNode textNode = contentObj.get("text");
        if (textNode == null || textNode.isNull() || textNode.asText().isEmpty()) {
            return HarEntry.BodyCapture.unavailable("empty");
        }
        long bodySize = contentObj.path("bodySize").asLong(-1);
        if (bodySize > MAX_BODY_BYTES_CHECKED) return HarEntry.BodyCapture.unavailable("too_large");

        String text = textNode.asText();
        String encoding = contentObj.path("encoding").asText(null);
        if ("base64".equals(encoding)) {
            try {
                text = new String(Base64.getDecoder().decode(text), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return HarEntry.BodyCapture.unavailable("decode_error");
            }
        }
        String mimeType = contentObj.path("mimeType").asText("");
        if (!mimeType.contains("json")) return HarEntry.BodyCapture.unavailable("non_json_content_type");

        JsonNode parsed;
        try {
            parsed = MAPPER.readTree(text);
        } catch (Exception e) {
            return HarEntry.BodyCapture.unavailable("invalid_or_truncated_json");
        }
        return new HarEntry.BodyCapture(true, null, mimeType, parsed);
    }

    private static Map<String, String> headersOf(JsonNode headersArray) {
        Map<String, String> out = new LinkedHashMap<>();
        if (headersArray != null && headersArray.isArray()) {
            for (JsonNode h : headersArray) {
                String name = h.path("name").asText(null);
                if (name != null) out.put(name, h.path("value").asText(""));
            }
        }
        return out;
    }

    private static HarEntry normalizeEntry(JsonNode entryNode) {
        try {
            JsonNode req = entryNode.path("request");
            JsonNode res = entryNode.path("response");
            UrlParts urlParts = safeUrlParse(req.path("url").asText(""));
            String method = req.path("method").asText("GET").toLowerCase();
            int status = res.path("status").asInt(0);
            String startedDateTime = entryNode.path("startedDateTime").asText(java.time.Instant.EPOCH.toString());

            JsonNode postData = req.has("postData") ? req.get("postData") : null;
            JsonNode responseContent = res.has("content") ? res.get("content") : null;

            return new HarEntry(
                    method,
                    urlParts.path(),
                    urlParts.query(),
                    status,
                    headersOf(req.get("headers")),
                    headersOf(res.get("headers")),
                    extractBody(postData),
                    extractBody(responseContent),
                    startedDateTime
            );
        } catch (Exception e) {
            return null;
        }
    }
}
