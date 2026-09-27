package com.driftguard.engine;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.TreeSet;

/**
 * ShapeFingerprinter — produces a structural signature of a JSON value:
 * object keys are sorted (order-independent) and every primitive is replaced
 * by its type name (values themselves never affect the result). Two payloads
 * that only differ in data, not structure, fingerprint identically — which is
 * what lets DriftGuard aggregate many observed occurrences of the same issue
 * into a single Finding with a count instead of one row per occurrence.
 */
public final class ShapeFingerprinter {

    private ShapeFingerprinter() {}

    private static final int DEFAULT_MAX_ARRAY_VARIANTS = 5;

    public static String computeShape(JsonNode value) {
        return computeShape(value, DEFAULT_MAX_ARRAY_VARIANTS);
    }

    public static String computeShape(JsonNode value, int maxArrayVariants) {
        if (value == null || value.isNull()) return "null";
        if (value.isArray()) {
            if (value.isEmpty()) return "[]";
            TreeSet<String> variants = new TreeSet<>();
            for (JsonNode el : value) variants.add(computeShape(el, maxArrayVariants));
            List<String> shown = new ArrayList<>();
            Iterator<String> it = variants.iterator();
            while (it.hasNext() && shown.size() < maxArrayVariants) shown.add(it.next());
            String suffix = variants.size() > maxArrayVariants ? ",..." : "";
            return "[" + String.join("|", shown) + suffix + "]";
        }
        if (value.isObject()) {
            List<String> keys = new ArrayList<>();
            value.fieldNames().forEachRemaining(keys::add);
            Collections.sort(keys);
            StringBuilder sb = new StringBuilder("{");
            for (int i = 0; i < keys.size(); i++) {
                if (i > 0) sb.append(',');
                String k = keys.get(i);
                sb.append('"').append(k.replace("\"", "\\\"")).append("\":");
                sb.append(computeShape(value.get(k), maxArrayVariants));
            }
            return sb.append('}').toString();
        }
        if (value.isIntegralNumber()) return "integer";
        if (value.isNumber()) return "number";
        if (value.isBoolean()) return "boolean";
        return "string";
    }

    /** Small, fast, dependency-free hash — collision resistance only needs to hold within one report. */
    public static String hash(String shape) {
        long h1 = 0xdeadbeefL ^ shape.length();
        long h2 = 0x41c6ce57L ^ shape.length();
        for (int i = 0; i < shape.length(); i++) {
            int ch = shape.charAt(i);
            h1 = (h1 ^ ch) * 2654435761L;
            h2 = (h2 ^ ch) * 1597334677L;
        }
        return Long.toHexString(h1 & 0xffffffffL) + Long.toHexString(h2 & 0xffffffffL);
    }

    public static String fingerprint(JsonNode value) {
        return hash(computeShape(value));
    }
}
