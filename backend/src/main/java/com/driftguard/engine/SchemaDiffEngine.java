package com.driftguard.engine;

import com.driftguard.engine.model.Violation;
import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.models.media.Schema;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * SchemaDiffEngine — recursively compares a parsed JSON value (Jackson
 * JsonNode) against an OpenAPI 3.0.x schema node (swagger-parser's Schema).
 * Supports primitives, objects, arrays, required[], nullable,
 * additionalProperties (bool|schema), allOf, and *local* $ref
 * ("#/components/schemas/X"). Anything else unsupported (oneOf/anyOf/not,
 * external $ref, untyped/refless schema) is reported as NOT_EVALUATED_SCHEMA
 * rather than silently skipped or falsely flagged as a violation.
 *
 * Framework/database independent: only depends on swagger-parser's model
 * classes and Jackson's JsonNode — no Spring, no persistence.
 */
@SuppressWarnings("rawtypes")
public final class SchemaDiffEngine {

    private SchemaDiffEngine() {}

    private static final int MAX_REF_DEPTH = 20;
    private static final int MAX_ARRAY_ITEMS_CHECKED = 20;

    private record Resolution(Schema schema, String unsupported) {
        static Resolution ok(Schema s) { return new Resolution(s, null); }
        static Resolution blocked(String reason) { return new Resolution(null, reason); }
    }

    private static Resolution resolve(Schema schema, Map<String, Schema> components, int depth) {
        if (schema == null) return Resolution.blocked("missing_schema");
        if (depth > MAX_REF_DEPTH) return Resolution.blocked("ref_cycle_or_too_deep");

        if (schema.get$ref() != null) {
            String ref = schema.get$ref();
            if (!ref.startsWith("#/components/schemas/")) return Resolution.blocked("external_ref_blocked");
            String name = ref.substring("#/components/schemas/".length());
            Schema target = components.get(name);
            if (target == null) return Resolution.blocked("unresolvable_local_ref");
            return resolve(target, components, depth + 1);
        }

        if ((schema.getOneOf() != null && !schema.getOneOf().isEmpty())
                || (schema.getAnyOf() != null && !schema.getAnyOf().isEmpty())
                || schema.getNot() != null) {
            return Resolution.blocked("oneOf_anyOf_not_unsupported");
        }

        if (schema.getAllOf() != null && !schema.getAllOf().isEmpty()) {
            Schema merged = new Schema();
            merged.setType("object");
            Map<String, Schema> mergedProps = new LinkedHashMap<>();
            List<String> mergedRequired = new ArrayList<>();
            for (Object subObj : schema.getAllOf()) {
                Schema sub = (Schema) subObj;
                Resolution r = resolve(sub, components, depth + 1);
                if (r.unsupported() != null) return r;
                Schema s = r.schema();
                if (s.getType() != null) merged.setType(s.getType());
                if (s.getProperties() != null) mergedProps.putAll(s.getProperties());
                if (s.getRequired() != null) mergedRequired.addAll(s.getRequired());
                if (s.getAdditionalProperties() != null) merged.setAdditionalProperties(s.getAdditionalProperties());
                if (Boolean.TRUE.equals(s.getNullable())) merged.setNullable(true);
                if (s.getItems() != null) merged.setItems(s.getItems());
            }
            merged.setProperties(mergedProps);
            merged.setRequired(mergedRequired);
            return Resolution.ok(merged);
        }

        return Resolution.ok(schema);
    }

    private static String typeOfValue(JsonNode v) {
        if (v == null || v.isNull()) return "null";
        if (v.isArray()) return "array";
        if (v.isObject()) return "object";
        if (v.isIntegralNumber()) return "integer";
        if (v.isNumber()) return "number";
        if (v.isBoolean()) return "boolean";
        return "string";
    }

    private static boolean isJsonTypeMatch(String declared, JsonNode value) {
        return switch (declared) {
            case "integer" -> value.isIntegralNumber();
            case "number" -> value.isNumber();
            case "string" -> value.isTextual();
            case "boolean" -> value.isBoolean();
            case "object" -> value.isObject();
            case "array" -> value.isArray();
            default -> false;
        };
    }

    public static void diffValue(Schema rawSchema, JsonNode value, String path, Map<String, Schema> components, List<Violation> violations) {
        Resolution res = resolve(rawSchema, components, 0);
        if (res.unsupported() != null) {
            violations.add(new Violation(path, Violation.NOT_EVALUATED_SCHEMA, res.unsupported(), typeOfValue(value)));
            return;
        }
        Schema schema = res.schema();

        if (value == null || value.isNull()) {
            if (Boolean.TRUE.equals(schema.getNullable())) return;
            if (schema.getType() == null) {
                violations.add(new Violation(path, Violation.NOT_EVALUATED_SCHEMA, "untyped_schema", "null"));
                return;
            }
            violations.add(new Violation(path, Violation.NULL_NOT_ALLOWED, schema.getType(), "null"));
            return;
        }

        String declared = schema.getType();
        if (declared == null) {
            if (schema.getProperties() != null && !schema.getProperties().isEmpty()) declared = "object";
            else if (schema.getAdditionalProperties() != null) declared = "object";
            else if (schema.getItems() != null) declared = "array";
            else {
                violations.add(new Violation(path, Violation.NOT_EVALUATED_SCHEMA, "untyped_schema", typeOfValue(value)));
                return;
            }
        }

        if (!isJsonTypeMatch(declared, value)) {
            violations.add(new Violation(path, Violation.TYPE_MISMATCH, declared, typeOfValue(value)));
            return; // wrong type already reported; don't cascade further errors from this node
        }

        if (declared.equals("object")) {
            Map<String, Schema> props = schema.getProperties() != null ? schema.getProperties() : Map.of();
            List<String> required = schema.getRequired() != null ? schema.getRequired() : List.of();
            for (String reqKey : required) {
                if (!value.has(reqKey)) {
                    violations.add(new Violation(path + "." + reqKey, Violation.MISSING_REQUIRED_FIELD, reqKey, "absent"));
                }
            }
            Object additionalProps = schema.getAdditionalProperties();
            boolean additionalAllowed = !(additionalProps instanceof Boolean b && !b);
            Schema additionalSchema = (additionalProps instanceof Schema s) ? s : null;

            Iterator<String> fieldNames = value.fieldNames();
            while (fieldNames.hasNext()) {
                String key = fieldNames.next();
                JsonNode childValue = value.get(key);
                if (props.containsKey(key)) {
                    diffValue(props.get(key), childValue, path + "." + key, components, violations);
                } else if (additionalSchema != null) {
                    diffValue(additionalSchema, childValue, path + "." + key, components, violations);
                } else if (!additionalAllowed) {
                    violations.add(new Violation(path + "." + key, Violation.UNEXPECTED_ADDITIONAL_PROPERTY, "not_present", key));
                }
                // additionalAllowed==true with no explicit schema: extra keys are permitted, nothing to flag.
            }
        } else if (declared.equals("array")) {
            Schema itemSchema = schema.getItems();
            if (itemSchema != null) {
                int cap = Math.min(value.size(), MAX_ARRAY_ITEMS_CHECKED);
                for (int i = 0; i < cap; i++) {
                    diffValue(itemSchema, value.get(i), path + "[" + i + "]", components, violations);
                }
            }
        }
    }

    public static List<Violation> diffBody(Schema schema, JsonNode value, Map<String, Schema> components) {
        List<Violation> violations = new ArrayList<>();
        diffValue(schema, value, "$", components, violations);
        return violations;
    }
}
