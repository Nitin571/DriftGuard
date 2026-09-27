package com.driftguard.engine.model;

/** One raw schema-diff violation before it's turned into a classified/aggregated Finding. */
public record Violation(String jsonPath, String type, String expected, String actual) {
    public static final String NOT_EVALUATED_SCHEMA = "NOT_EVALUATED_SCHEMA";
    public static final String MISSING_REQUIRED_FIELD = "MISSING_REQUIRED_FIELD";
    public static final String TYPE_MISMATCH = "TYPE_MISMATCH";
    public static final String UNEXPECTED_ADDITIONAL_PROPERTY = "UNEXPECTED_ADDITIONAL_PROPERTY";
    public static final String NULL_NOT_ALLOWED = "NULL_NOT_ALLOWED";
}
