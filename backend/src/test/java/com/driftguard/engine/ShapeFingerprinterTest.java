package com.driftguard.engine;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ShapeFingerprinterTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private JsonNode json(String s) throws Exception { return MAPPER.readTree(s); }

    @Test
    void computeShape_ignoresKeyOrder() throws Exception {
        assertEquals(ShapeFingerprinter.computeShape(json("{\"id\":1,\"name\":\"x\"}")),
                ShapeFingerprinter.computeShape(json("{\"name\":\"x\",\"id\":1}")));
    }

    @Test
    void computeShape_ignoresPrimitiveValues() throws Exception {
        assertEquals(ShapeFingerprinter.computeShape(json("{\"id\":1,\"name\":\"alice\"}")),
                ShapeFingerprinter.computeShape(json("{\"id\":999,\"name\":\"bob\"}")));
    }

    @Test
    void computeShape_distinguishesDifferentObjectShapes() throws Exception {
        assertNotEquals(ShapeFingerprinter.computeShape(json("{\"id\":1,\"name\":\"x\"}")),
                ShapeFingerprinter.computeShape(json("{\"id\":1,\"title\":\"x\"}")));
    }

    @Test
    void computeShape_homogeneousArrayCollapsesToOneVariant() throws Exception {
        assertEquals("[{\"id\":integer}]", ShapeFingerprinter.computeShape(json("[{\"id\":1},{\"id\":2}]")));
    }

    @Test
    void fingerprint_stableForIdenticalShapes() throws Exception {
        assertEquals(ShapeFingerprinter.fingerprint(json("{\"id\":1,\"name\":\"a\"}")),
                ShapeFingerprinter.fingerprint(json("{\"name\":\"zzz\",\"id\":42}")));
    }
}
