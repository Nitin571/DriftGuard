package com.driftguard.engine;

/** Thrown for any malformed/oversized/unsupported upload. Maps to HTTP 400 at the controller layer. */
public class ValidationException extends RuntimeException {
    public ValidationException(String message) {
        super(message);
    }
}
