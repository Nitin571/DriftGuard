package com.driftguard.engine;

import com.driftguard.engine.model.Violation;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.models.media.Schema;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SchemaDiffEngineTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    @SuppressWarnings("rawtypes")
    private Schema schema(String type, List<String> required, Map<String, Schema> properties, Object additionalProperties) {
        Schema s = new Schema();
        s.setType(type);
        s.setRequired(required);
        s.setProperties(properties);
        s.setAdditionalProperties(additionalProperties);
        return s;
    }

    @Test
    void diffBody_detectsMissingRequiredField() throws Exception {
        Schema idSchema = schema("integer", null, null, null);
        Schema nameSchema = schema("string", null, null, null);
        Schema obj = schema("object", List.of("id", "name"), Map.of("id", idSchema, "name", nameSchema), null);

        JsonNode value = MAPPER.readTree("{\"id\":1}");
        List<Violation> violations = SchemaDiffEngine.diffBody(obj, value, Map.of());
        assertEquals(1, violations.size());
        assertEquals(Violation.MISSING_REQUIRED_FIELD, violations.get(0).type());
        assertEquals("$.name", violations.get(0).jsonPath());
    }

    @Test
    void diffBody_detectsTypeMismatch() throws Exception {
        Schema ageSchema = schema("integer", null, null, null);
        Schema obj = schema("object", null, Map.of("age", ageSchema), null);
        JsonNode value = MAPPER.readTree("{\"age\":\"thirty\"}");
        List<Violation> violations = SchemaDiffEngine.diffBody(obj, value, Map.of());
        assertEquals(Violation.TYPE_MISMATCH, violations.get(0).type());
    }

    @Test
    void diffBody_additionalPropertiesFalseFlagsUnexpectedKeys() throws Exception {
        Schema titleSchema = schema("string", null, null, null);
        Schema obj = schema("object", null, Map.of("title", titleSchema), Boolean.FALSE);
        JsonNode value = MAPPER.readTree("{\"title\":\"x\",\"extra\":\"y\"}");
        List<Violation> violations = SchemaDiffEngine.diffBody(obj, value, Map.of());
        assertEquals(1, violations.size());
        assertEquals(Violation.UNEXPECTED_ADDITIONAL_PROPERTY, violations.get(0).type());
    }

    @Test
    void diffBody_nullableTrueAllowsNull_falseFlagsIt() throws Exception {
        Schema nullableNote = schema("string", null, null, null);
        nullableNote.setNullable(true);
        Schema nullableObj = schema("object", null, Map.of("note", nullableNote), null);
        assertEquals(0, SchemaDiffEngine.diffBody(nullableObj, MAPPER.readTree("{\"note\":null}"), Map.of()).size());

        Schema strictNote = schema("string", null, null, null);
        Schema strictObj = schema("object", null, Map.of("note", strictNote), null);
        List<Violation> violations = SchemaDiffEngine.diffBody(strictObj, MAPPER.readTree("{\"note\":null}"), Map.of());
        assertEquals(Violation.NULL_NOT_ALLOWED, violations.get(0).type());
    }

    @Test
    void diffBody_blocksExternalRef() throws Exception {
        Schema ref = new Schema();
        ref.set$ref("https://example.com/other.json#/Widget");
        List<Violation> violations = SchemaDiffEngine.diffBody(ref, MAPPER.readTree("{}"), Map.of());
        assertEquals(Violation.NOT_EVALUATED_SCHEMA, violations.get(0).type());
        assertEquals("external_ref_blocked", violations.get(0).expected());
    }

    @Test
    void diffBody_oneOfIsNotEvaluated() throws Exception {
        Schema branch1 = schema("string", null, null, null);
        Schema branch2 = schema("object", null, null, null);
        Schema oneOf = new Schema();
        oneOf.setOneOf(List.of(branch1, branch2));
        List<Violation> violations = SchemaDiffEngine.diffBody(oneOf, MAPPER.readTree("\"either works\""), Map.of());
        assertEquals(Violation.NOT_EVALUATED_SCHEMA, violations.get(0).type());
    }
}
